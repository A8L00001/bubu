import type { ActionCard } from '../types';
import { newId } from '../lib/id';

export const DEMO_CARD_ID = 'demo-review';

export function createDemoCard(now = Date.now()): ActionCard {
  return {
    version: 1,
    id: DEMO_CARD_ID,
    title: '独立完成复诊报到',
    purpose: '自己去门诊楼报到、候诊，看完医生后平安回家。',
    destination: '市第一医院 · 门诊楼',
    dateText: '周三上午 9:30',
    estimatedMinutes: 45,
    prepItems: ['医保卡或就诊卡', '上次的检查单', '水杯', '手机充好电'],
    steps: [
      {
        id: newId('s'),
        title: '出门前，再检查一遍东西',
        hint: '医保卡或就诊卡、检查单、手机，确认都在包里。',
        detailHint:
          '可以把要带的东西先放在门口鞋柜上，穿鞋时一件一件放进随身包，再数一遍。',
      },
      {
        id: newId('s'),
        title: '到门诊楼，找到导诊台',
        hint: '走进门诊楼，找穿工作马甲或站在导诊台后的工作人员。',
        detailHint:
          '别着急往里走，先在入口附近看指示牌。找不到就问工作人员：“请问导诊台在哪里？”',
      },
      {
        id: newId('s'),
        title: '在导诊台完成报到',
        hint: '把就诊卡拿在手上，说：“我来复诊报到，请问在哪里办？”',
        detailHint:
          '把就诊卡和手机里的挂号信息拿在手上。听不清就请对方再说一遍，不用不好意思。',
      },
      {
        id: newId('s'),
        title: '在候诊区等叫号',
        hint: '坐下来，注意看屏幕、听广播。叫到名字再去诊室。',
        detailHint:
          '尽量坐在离诊室近的位置，检查单拿在手里。怕错过，可以请旁边的人帮忙留意一下。',
      },
      {
        id: newId('s'),
        title: '看完医生，收好单据',
        hint: '医生给的单据都收好，按上面的地点去取药或回家。',
        detailHint:
          '单据不要折、不要丢。看不清就问护士，或者到一楼服务台请人指一下。',
      },
      {
        id: newId('s'),
        title: '离开医院前，给家人报个平安',
        hint: '找个安静的地方坐一下，喝口水，再给家人发个消息。',
        detailHint:
          '完成这张卡后，可以把“我完成了”的消息分享给家人，让他们放心。',
      },
    ],
    contact: { name: '小岚', relation: '女儿', phone: '13800000000' },
    closing: '不着急，一步一步来。今天这件事，你自己就能办成。',
    isDemo: true,
    createdAt: now,
    updatedAt: now,
  };
}