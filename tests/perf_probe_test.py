"""Exercise the browser probe's statistics without a browser or Playwright."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

if __package__:
    from .webgl_perf import distribution, interruption_states, save_report, segment, summarize
else:
    from webgl_perf import distribution, interruption_states, save_report, segment, summarize


def frame(time, motion='cast', quality='high', partial=False):
    return dict(time=time, motion=motion, quality=quality, partial=partial,
                buffer=[1600, 720] if quality == 'high' else [1200, 540])


class FrameMetrics(unittest.TestCase):
    def test_interrupt_requires_a_single_live_draw_to_cast_transition(self):
        def record(*states):
            return interruption_states([frame(i, m) for i, m in enumerate(states)])
        self.assertEqual(record('draw', 'cast', 'cast', 'idle'), ['draw', 'cast', 'idle'])
        for states in [(), ('draw', 'idle', 'cast', 'idle'), ('draw', 'cast'),
                       ('draw', 'idle'), ('draw', 'cast', 'draw', 'idle'),
                       ('draw', 'cast', 'slide', 'cast', 'idle')]:
            with self.subTest(states=states), self.assertRaises(AssertionError):
                record(*states)

    def test_partial_samples_survive_failure_and_full_report_only_replaces_on_success(self):
        with TemporaryDirectory() as root:
            output = Path(root) / 'run' / 'perf.json'
            partial = output.with_name('perf.partial.json')
            prior = {'results': [{'engine': 'previous'}]}
            save_report(output, prior, complete=True)
            report = {'results': [{'engine': 'chromium'}]}
            save_report(output, report)
            current = {'engine': 'webkit', 'samples': []}
            for i in (1, 2):
                current['samples'].append({'round': i})
                save_report(output, report, current)
                self.assertEqual(json.loads(partial.read_text(encoding='utf-8')),
                                 {**report, 'status': 'partial', 'in_progress': current})
            with self.assertRaises(AssertionError):
                interruption_states([frame(1, 'draw'), frame(2, 'idle'), frame(3), frame(4, 'idle')])
            self.assertEqual(json.loads(output.read_text(encoding='utf-8')), prior)
            self.assertEqual(json.loads(partial.read_text(encoding='utf-8'))['in_progress'], current)
            report['results'].append(current)
            save_report(output, report, complete=True)
            self.assertEqual(json.loads(output.read_text(encoding='utf-8')), report)
            self.assertEqual(list(output.parent.iterdir()), [output])

    def test_first_motion_after_click_to_first_idle_only(self):
        sample = segment([
            frame(1), frame(12, 'idle'), frame(19), frame(99),
            frame(121, 'slide', 'balanced', True),
            frame(141, 'idle', 'balanced', True), frame(152, 'draw'),
        ], 10, 'cast')
        self.assertEqual(sample['motion'], ['cast', 'slide', 'idle'])
        self.assertEqual(sample['click_to_first_ms'], 9)
        self.assertEqual(sample['click_to_idle_ms'], 131)
        self.assertEqual(sample['intervals_ms'], [80, 22, 20])
        self.assertEqual(sample['buffers'][-1], {'frame': 2, 'size': [1200, 540]})
        self.assertEqual(sample['render_modes'][-1],
                         {'frame': 2, 'quality': 'balanced', 'partial': True})

    def test_missing_or_interrupted_motion_is_not_a_successful_sample(self):
        for frames in ([frame(4, 'idle')], [frame(2), frame(3)],
                       [frame(1), frame(2, 'draw'), frame(3, 'idle')]):
            with self.assertRaises(AssertionError):
                segment(frames, 0, 'cast')
        with self.assertRaises(AssertionError):
            segment([frame(1), frame(12, 'idle')], None, 'cast')

    def test_measures_first_gap_once_per_round(self):
        one = segment([frame(1), frame(101), frame(104), frame(107, 'idle')], 0, 'cast')
        two = segment([frame(2), frame(52, 'idle')], 0, 'cast')
        report = summarize([one, two])
        self.assertEqual(report['frames_per_animation'], [4, 2])
        self.assertEqual(report['median_ms'], 26.5)
        self.assertEqual(report['first_interval']['median_ms'], 75)
        self.assertEqual(report['click_to_first']['median_ms'], 1.5)
        self.assertEqual(report['over_50ms'], 1)
        self.assertEqual(distribution(range(1, 21))['p95_ms'], 19)


if __name__ == '__main__':
    unittest.main()
