import { useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Download,
  Footprints,
  PencilLine,
  Play,
  Plus,
  Share2,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';
import { StepRail } from '../components/StepRail';
import { useToast } from '../components/Toast';
import { DEMO_CARD_ID } from '../data/demo';
import { clearCardDraft, draftKey } from '../lib/draft';
import { formatDateTime } from '../lib/format';
import { FEELING_LABELS } from '../lib/messages';
import {
  deleteCard,
  getCard,
  listCards,
  listCompletions,
  restoreDemoCard,
} from '../lib/storage';
import type { ActionCard, CompletionRecord } from '../types';
import { ImportTemplateSheet } from './child/ImportTemplateSheet';
import { ShareTemplateSheet } from './child/ShareTemplateSheet';

interface ChildCardsViewProps {
  navigate: (path: string) => void;
}

function IconAction({
  label,
  onClick,
  children,
  danger = false,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={
        'grid h-11 w-11 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 ' +
        (danger ? 'hover:text-rose' : 'hover:text-ink')
      }
    >
      {children}
    </button>
  );
}

function CardStatus({
  card,
  completions,
}: {
  card: ActionCard;
  completions: CompletionRecord[];
}) {
  const latest = completions[0];
  const status = card.lastRun ? '进行中' : latest ? '已完成' : '未开始';

  return (
    <div className="mt-3 space-y-1.5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-muted">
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
        {card.lastRun ? (
          <span>上次停在第 {card.lastRun.stepIndex + 1} 步，可以接着做</span>
        ) : latest ? (
          <span>最近一次 {formatDateTime(latest.finishedAt)}</span>
        ) : (
          <span>进入长辈模式后，每一步都会自动保存进度</span>
        )}
      </p>
      {latest ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-muted">
          <span>本机完成 {completions.length} 次</span>
          {latest.feeling ? <span>· {FEELING_LABELS[latest.feeling]}</span> : null}
          {latest.difficultStepIndexes?.length ? (
            <span>· 有 {latest.difficultStepIndexes.length} 步遇到困难</span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

export function ChildCardsView({ navigate }: ChildCardsViewProps) {
  const toast = useToast();
  const [cards, setCards] = useState<ActionCard[]>(() => listCards());
  const [shareTarget, setShareTarget] = useState<ActionCard | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActionCard | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const demoMissing = !getCard(DEMO_CARD_ID);
  const completions = listCompletions();

  const refresh = () => setCards(listCards());

  const handleDelete = () => {
    if (!deleteTarget) return;
    const { persisted } = deleteCard(deleteTarget.id);
    if (!persisted) {
      setDeleteError('未能完全删除，卡片或完成记录可能仍留在本机。请检查浏览器隐私设置或存储空间后重试。');
      return;
    }
    clearCardDraft(draftKey(deleteTarget.id));
    setDeleteTarget(null);
    setDeleteError(null);
    refresh();
    toast('行动卡已删除');
  };

  const handleRestoreDemo = () => {
    restoreDemoCard();
    refresh();
    toast('示例卡片已载入');
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-5 sm:px-6 sm:pt-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-3 text-[15px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          入口
        </button>
        <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
          <Smartphone size={15} aria-hidden="true" />
          仅保存在本机
        </span>
      </div>

      <header className="mt-5">
        <p className="text-[13px] font-medium text-muted">子女准备</p>
        <h1 className="mt-1 text-[30px] font-semibold tracking-tight text-ink sm:text-[34px]">行动卡</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
          写清楚每一步和遇到困难时怎么办，爸妈就能更从容地自己来。
        </p>
      </header>

      <div className="mt-5 flex gap-2.5">
        <Button
          className="flex-1 sm:flex-none"
          onClick={() => navigate('/cards/new')}
          icon={<Plus size={18} aria-hidden="true" />}
        >
          新建行动卡
        </Button>
        <Button
          variant="secondary"
          onClick={() => setImportOpen(true)}
          icon={<Download size={18} aria-hidden="true" />}
        >
          导入模板
        </Button>
      </div>

      {cards.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-line bg-paper text-muted">
            <Footprints size={24} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold text-ink">还没有行动卡</h2>
          <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
            先创建一张，或者载入示例卡片看看完整流程。示例中的所有信息都是虚构的。
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button onClick={() => navigate('/cards/new')} icon={<Plus size={18} />}>
              创建第一张
            </Button>
            <Button variant="secondary" onClick={handleRestoreDemo} icon={<Footprints size={18} />}>
              载入示例卡片
            </Button>
          </div>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {cards.map((card) => {
            const cardCompletions = completions.filter((record) => record.cardId === card.id);
            const latestCompletion = cardCompletions[0];
            return (
              <li key={card.id}>
                <article className="relative overflow-hidden rounded-card border border-line bg-surface p-5 transition-[border-color] hover:border-green/25 sm:p-6">
                  {card.lastRun ? (
                    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-green/50" />
                  ) : null}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[21px] font-semibold leading-snug text-ink">{card.title}</h2>
                        {card.isDemo ? (
                          <span className="text-[12px] font-medium text-amber">
                            示例
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-muted">
                        {card.purpose || '按下面的步骤，一步一步来完成。'}
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      <IconAction label="分享行动卡" onClick={() => setShareTarget(card)}>
                        <Share2 size={19} aria-hidden="true" />
                      </IconAction>
                      <IconAction
                        label="删除行动卡"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(card);
                        }}
                        danger
                      >
                        <Trash2 size={19} aria-hidden="true" />
                      </IconAction>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-muted">
                    <span className="tabular-nums">{card.steps.length} 个步骤</span>
                    {card.estimatedMinutes ? (
                      <span className="tabular-nums">大约 {card.estimatedMinutes} 分钟</span>
                    ) : null}
                    {card.destination ? <span>{card.destination}</span> : null}
                  </div>

                  <CardStatus card={card} completions={cardCompletions} />

                  <div className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-paper px-3 py-2.5">
                    <span className="shrink-0 text-[12px] font-medium text-muted">路线</span>
                    <StepRail
                      compact
                      total={card.steps.length}
                      current={
                        card.lastRun
                          ? card.lastRun.stepIndex + 1
                          : latestCompletion
                            ? card.steps.length
                            : 0
                      }
                      completed={
                        card.lastRun || !latestCompletion
                          ? undefined
                          : card.steps.map((_, index) => index + 1)
                      }
                      label={`${card.title} 的步骤进度`}
                      className="min-w-0 flex-1"
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      size="md"
                      onClick={() => navigate(`/run/${card.id}`)}
                      icon={<Play size={16} aria-hidden="true" />}
                    >
                      进入长辈模式
                    </Button>
                    <Button
                      size="md"
                      variant="secondary"
                      onClick={() => navigate(`/cards/${card.id}/edit`)}
                      icon={<PencilLine size={16} aria-hidden="true" />}
                    >
                      编辑
                    </Button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {demoMissing ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface/70 px-4 py-3">
          <p className="text-[14px] text-muted">想再看看完整示例？</p>
          <Button variant="ghost" size="md" onClick={handleRestoreDemo} icon={<Footprints size={16} />}>
            载入示例卡片
          </Button>
        </div>
      ) : null}

      <p className="mt-8 text-center text-[12.5px] leading-relaxed text-muted">
        卡片与完成记录只保存在这台设备的浏览器里，不会自动同步到其他手机。
      </p>

      {shareTarget ? (
        <ShareTemplateSheet
          card={shareTarget}
          open={Boolean(shareTarget)}
          onClose={() => setShareTarget(null)}
        />
      ) : null}

      <Sheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="删除这张行动卡？"
        description={
          deleteTarget
            ? `「${deleteTarget.title}」和它的完成记录会从这台设备删除，无法恢复。`
            : undefined
        }
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" block onClick={() => setDeleteTarget(null)}>
              保留
            </Button>
            <Button variant="danger" block onClick={handleDelete}>
              删除
            </Button>
          </div>
        }
      >
        {deleteError ? (
          <p role="alert" className="mb-3 rounded-xl border border-rose-line bg-rose-soft px-3.5 py-3 text-[14px] text-rose">
            {deleteError}
          </p>
        ) : null}
        <p className="text-[14px] leading-relaxed text-muted">
          如果只是暂时不想做，可以回到列表，进度会继续保留。
        </p>
      </Sheet>

      <ImportTemplateSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(cardId) => {
          setImportOpen(false);
          refresh();
          toast('模板已导入，请补充地点和联系人');
          navigate(`/cards/${cardId}/edit`);
        }}
      />
    </div>
  );
}