import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Heart,
  ListChecks,
  MessageCircleHeart,
  Share2,
  Smartphone,
} from 'lucide-react';
import { Button } from '../components/Button';
import { FamilyNote } from '../components/FamilyNote';
import { MissingCard } from '../components/MissingCard';
import { Sheet } from '../components/Sheet';
import { StepRail } from '../components/StepRail';
import { TextSizeButton } from '../components/TextSizeButton';
import { canUseSystemShare, copyText, shareText } from '../lib/share';
import {
  buildCompletionMessage,
  FEELING_OPTIONS,
} from '../lib/messages';
import {
  getCard,
  isStoragePersistent,
  listCompletions,
  updateCompletionDifficulties,
  updateCompletionFeeling,
} from '../lib/storage';
import type { ActionCard, Feeling } from '../types';

interface RunDoneViewProps {
  cardId: string;
  recordId?: string;
  navigate: (path: string) => void;
}

export function RunDoneView({ cardId, recordId, navigate }: RunDoneViewProps) {
  const [card] = useState<ActionCard | null>(() => getCard(cardId));
  const [record, setRecord] = useState(() => {
    if (!recordId) return null;
    return listCompletions(cardId).find((item) => item.id === recordId) ?? null;
  });
  const [feeling, setFeeling] = useState<Feeling | null>(record?.feeling ?? null);
  const [difficulties, setDifficulties] = useState<number[]>(
    record?.difficultStepIndexes ?? [],
  );
  const [shareOpen, setShareOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const storagePersistent = isStoragePersistent();
  const showPersistenceWarning = !storagePersistent && (record !== null || !recordId);
  const shareSupported = canUseSystemShare();

  useEffect(() => {
    if (shareOpen) setStatus(null);
  }, [shareOpen]);

  const message = useMemo(
    () => (card ? buildCompletionMessage(card, feeling) : ''),
    [card, feeling],
  );

  if (!card) return <MissingCard navigate={navigate} />;

  const chooseFeeling = (value: Feeling) => {
    setFeeling(value);
    if (record) {
      updateCompletionFeeling(record.id, value);
      setRecord({ ...record, feeling: value });
    }
  };

  const toggleDifficulty = (index: number) => {
    const next = difficulties.includes(index)
      ? difficulties.filter((item) => item !== index)
      : [...difficulties, index].sort((a, b) => a - b);
    setDifficulties(next);
    if (record) {
      updateCompletionDifficulties(record.id, next);
      setRecord({ ...record, difficultStepIndexes: next });
    }
  };

  const handleCopy = async () => {
    const copied = await copyText(message);
    setStatus(copied ? '已复制，可以到微信里粘贴给家人。' : '复制失败，请长按上面的文字手动复制。');
  };

  const handleShare = async () => {
    const result = await shareText('我完成了', message);
    if (result === 'shared') setStatus('已打开系统分享。');
    else if (result === 'copied') setStatus('这台设备不支持系统分享，已复制消息。');
    else if (result === 'failed') setStatus('分享失败，请长按上面的文字手动复制。');
  };

  return (
    <div className="elder-theme mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-12 pt-5 sm:px-6 sm:pt-8">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-3 text-[16px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
        >
          <ArrowLeft size={19} aria-hidden="true" />
          首页
        </button>
        <div className="flex items-center gap-2">
          <TextSizeButton className="px-2.5 text-[13px]" />
        </div>
      </header>

      <main className="rise flex flex-1 flex-col pt-8">
        <div className="flex justify-center">
          <span className="done-check grid h-20 w-20 place-items-center rounded-full bg-green text-white shadow-button ring-8 ring-green-soft/60">
            <svg viewBox="0 0 48 48" className="h-10 w-10" aria-hidden="true">
              <path
                d="M13 25l8 8 15-17"
                fill="none"
                stroke="currentColor"
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>

        <h1 className="elder-title mt-7 text-center text-ink">
          今天这件事，
          <br />
          <span className="text-green">你自己完成了</span>
        </h1>
        <p className="elder-body mt-3 text-center text-muted">
          不是别人替你做的，是你一步一步完成的。
        </p>

        <div className="mx-auto mt-6 w-60 max-w-full">
          <StepRail
            total={card.steps.length}
            current={card.steps.length}
            completed={card.steps.map((_, index) => index + 1)}
            label="全部步骤已完成"
          />
          <div className="mt-1.5 flex items-center justify-between text-[12px] text-muted">
            <span>出发</span>
            <span>完成</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-center text-[14px] text-muted">
          <span>你确认完成 {card.steps.length} 个步骤</span>
          <span className="inline-flex items-center gap-1.5">
            <Smartphone size={14} aria-hidden="true" />
            {storagePersistent ? '本机记录' : '本次页面'}
          </span>
          {record || !storagePersistent ? (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-green" />
              {storagePersistent ? '已保存' : '未长期保存'}
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-center text-[12.5px] leading-relaxed text-muted">
          「完成」是你自己确认的任务状态，不代表医院业务已实际办结。实际情况以现场为准。
        </p>
        {showPersistenceWarning ? (
          <p role="alert" className="mt-3 rounded-2xl border border-amber-line bg-amber-soft px-4 py-3 text-center text-[14px] leading-relaxed text-amber">
            这台手机没有允许长期保存，完成记录刷新后会丢失。可以先用下面的「告诉家人」把结果发出去。
          </p>
        ) : null}

        {card.closing ? (
          <FamilyNote
            className="mt-6"
            label="写给你的话"
            icon={<Heart size={18} aria-hidden="true" />}
          >
            <p className="text-[18px] leading-relaxed text-ink">{card.closing}</p>
          </FamilyNote>
        ) : null}

        {record ? (
          <section className="mt-6 rounded-card border border-line bg-surface p-5">
            <h2 className="text-[18px] font-semibold text-ink">现在感觉怎么样？</h2>
            <p className="mt-1 text-[14px] text-muted">可以不选。选好后，家人能在这台设备上看到。</p>
            <div className="mt-4 grid gap-2.5" role="group" aria-label="选择感受">
              {FEELING_OPTIONS.map((option) => {
                const selected = feeling === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => chooseFeeling(option.value)}
                    aria-pressed={selected}
                    className={
                      'flex min-h-[72px] w-full items-center justify-between gap-3 rounded-control border border-1.5 border-control-border px-5 py-3 text-left text-[19px] font-medium shadow-sm transition-[border-color,background-color,box-shadow,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 active:scale-[0.99] ' +
                      (selected
                        ? 'border-green bg-green-soft/60 text-ink ring-1 ring-green/30'
                        : 'border-line bg-surface text-ink hover:-translate-y-0.5 hover:border-green/35 hover:shadow-md')
                    }
                  >
                    <span>{option.label}</span>
                    <span
                      className={
                        'grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition-colors ' +
                        (selected ? 'border-green bg-green text-white' : 'border-line-strong text-transparent')
                      }
                      aria-hidden="true"
                    >
                      <Check size={15} strokeWidth={2.5} />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <p className="mt-6 rounded-2xl border border-line bg-surface px-4 py-3 text-[14px] leading-relaxed text-muted">
            这次的完成记录没有保存到本机，但你已经完成了。
          </p>
        )}

        {record ? (
          <section className="mt-4 rounded-card border border-line bg-surface p-5">
            <h2 className="flex items-center gap-2 text-[18px] font-semibold text-ink">
              <ListChecks size={19} className="text-muted" aria-hidden="true" />
              哪些步骤遇到了困难？
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">
              可以选，也可以不选。记录下来，下次就能把提示写得更清楚。只保存在本机。
            </p>
            <div className="mt-3 grid gap-2">
              {card.steps.map((step, index) => {
                const selected = difficulties.includes(index);
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => toggleDifficulty(index)}
                    aria-pressed={selected}
                    className={
                      'flex min-h-[56px] items-center gap-2.5 rounded-xl border border-1.5 border-control-border px-4 py-3 text-left text-[17px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 ' +
                      (selected
                        ? 'border-amber bg-amber-soft/50 text-ink'
                        : 'border-line bg-surface text-ink hover:border-green/30')
                    }
                  >
                    <span className="shrink-0 text-[14px] font-medium tabular-nums text-muted">第 {index + 1} 步</span>
                    <span className="flex-1">{step.title}</span>
                    <AlertCircle
                      size={17}
                      className={
                        selected ? 'shrink-0 text-amber' : 'shrink-0 text-transparent'
                      }
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        <div className="mt-auto space-y-2.5 pt-8">
          <Button
            size="xl"
            block
            onClick={() => setShareOpen(true)}
            icon={<MessageCircleHeart size={22} />}
          >
            告诉家人
          </Button>
          <Button
            variant="secondary"
            size="lg"
            block
            onClick={() => navigate(`/run/${card.id}`)}
            icon={<BookOpen size={18} />}
          >
            再看一遍这张卡
          </Button>
          <Button variant="secondary" size="lg" block onClick={() => navigate('/')}>
            回到首页
          </Button>
        </div>

        <p className="mt-4 text-center text-[12.5px] leading-relaxed text-muted">
          完成记录只保存在这台设备，不会自动同步到其他手机。
        </p>
      </main>

      <Sheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="告诉家人"
        description="只发送这段报平安的话，不包含步骤、病历或联系方式。"
        footer={
          <div className="space-y-2">
            <Button block onClick={handleCopy} icon={<Copy size={18} />}>
              复制消息
            </Button>
            {shareSupported ? (
              <Button
                variant="secondary"
                block
                onClick={handleShare}
                icon={<Share2 size={18} />}
              >
                系统分享
              </Button>
            ) : null}
          </div>
        }
      >
        <div className="space-y-3">
          <p className="elder-subcopy rounded-xl border border-line bg-surface p-4 text-ink">
            {message}
          </p>
          <p className="text-[13px] leading-relaxed text-muted">
            消息不会自动发送，需要你在微信等应用里确认后再发出。
          </p>
          {status ? (
            <p role="status" className="rounded-lg border border-line bg-surface px-3.5 py-3 text-[14px] font-medium text-green">
              {status}
            </p>
          ) : null}
        </div>
      </Sheet>
    </div>
  );
}