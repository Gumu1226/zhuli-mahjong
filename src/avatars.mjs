// IDs are persisted in profiles, saved hands and match records. Append only.
export const avatarNames=[
 '青衣女子','剑客','熊猫','银发姑娘',
 '橘猫','垂耳兔','小熊猫','雪狐',
 '柴犬','小老虎','小黄鸭','水獭'
]
export const validFace=id=>Number.isInteger(id)&&id>=0&&id<avatarNames.length
