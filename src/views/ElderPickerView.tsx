import { useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Footprints,
  MapPin,
  Smartphone,
} from 'lucide-react';
import { Button } from '../components/Button';
import { StepRail } from '../components/StepRail';
import { TextSizeButton } from '../components/TextSizeButton';
import { formatEstimate } from '../lib/format';
import { listCards, listCompletions } from '../lib/storage';
import type { ActionCard } from '../types';

export function ElderPickerView({ navigate }: { navigate: (path: string) => void }) {
  const [cards] = useState<ActionCard[]>(() => listCards());
  const completions = listCompletions();

  return (
    <div className="elder-theme mx-auto min-h-dvh w-full max-w-xl px-5 pb-12 pt-5 sm:px-6 sm:pt-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg pr-3 text-[17px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
        >
          <ArrowLeft size={20} aria-hidden="true" />
          返回
        </button>
        <div className="flex items-center gap-2">
          <TextSizeButton />
          <span className="hidden items-center gap-1.5 text-[13px] font-medium text-muted sm:inline-flex">
            <Footprints size={14} aria-hidden="true" />
            大字模式
          </span>
        </div>
      </div>

      <header className="mt-7">
        <p className="text-[15px] font-medium text-muted">长辈模式</p>
        <h1 className="elder-title mt-2 text-ink">今天要做哪件事？</h1>
        <p className="elder-subcopy mt-2.5 text-muted">一次只做一件事。慢慢来，不着急。</p>
      </header>

      {cards.length === 0 ? (
        <div className="mt-8 rounded-card border border-dashed border-line bg-surface/60 px-6 py-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-line bg-paper text-muted">
            <Footprints size={24} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[22px] font-semibold text-ink">还没有行动卡</h2>
          <p className="mt-2 text-[18px] leading-relaxed text-muted">
            请让家人在入口页选择「我是子女」，先准备好一张卡。
          </p>
          <Button className="mt-6" onClick={() => navigate('/')} icon={<ArrowLeft size={18} />}>
            回到入口
          </Button>
        </div>
      ) : (
        <ul className="mt-7 space-y-4">
          {cards.map((card) => {
            const latest = completions.find((record) => record.cardId === card.id);
            const estimate = formatEstimate(card.estimatedMinutes);
            const status = card.lastRun ? '进行中' : latest ? '已完成' : '未开始';
            return (
              <li key={card.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/run/${card.id}`)}
                  className="group w-full rounded-card border border-1.5 border-control-border bg-surface p-5 text-left shadow-sm transition-[border-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:border-green/35 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="elder-card-title leading-snug text-ink">{card.title}</h2>
                        {card.isDemo ? (
                          <span className="text-[12px] font-medium text-amber">示例</span>
                        ) : null}
                      </div>
                      <p className="elder-subcopy mt-2 text-muted">
                        {card.purpose || '按步骤，一步一步来完成。'}
                      </p>
                    </div>
                    <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-paper text-muted transition-colors group-hover:border-green/30 group-hover:bg-green-soft group-hover:text-green">
                      <ChevronRight size={19} aria-hidden="true" />
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[16px] text-muted">
                    <span className="tabular-nums">{card.steps.length} 个步骤</span>
                    {estimate ? <span>{estimate}</span> : null}
                    {card.destination ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={16} aria-hidden="true" />
                        {card.destination}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-3 flex flex-wrap items-center gap-2 text-[15px] text-muted">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <span
                        aria-hidden="true"
                        className={
                          'h-1.5 w-1.5 rounded-full ' +
                          (status === '未开始' ? 'border border-muted/60' : 'bg-green')
                        }
                      />
                      {status}
                    </span>
                    <span>
                      {card.lastRun
                        ? `上次停在第 ${card.lastRun.stepIndex + 1} 步，可以接着做`
                        : latest
                          ? '已经完成过，想做的话可以再来一遍'
                          : '还没有开始，点开就可以一步一步做'}
                    </span>
                  </p>

                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-paper px-3 py-2.5">
                    <span className="shrink-0 text-[12px] font-medium text-muted">路线</span>
                    <StepRail
                      compact
                      total={card.steps.length}
                      current={card.lastRun ? card.lastRun.stepIndex + 1 : latest ? card.steps.length : 0}
                      completed={
                        card.lastRun || !latest
                          ? undefined
                          : card.steps.map((_, index) => index + 1)
                      }
                      label={`${card.title} 的步骤进度`}
                      className="min-w-0 flex-1"
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-[14px] leading-relaxed text-muted">
        <Smartphone size={15} aria-hidden="true" />
        进度保存在这台手机上，中途退出也没关系。
      </p>
    </div>
  );
}