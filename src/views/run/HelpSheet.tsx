import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Lightbulb,
  ListChecks,
  MessageCircleHeart,
  Phone,
  Share2,
  UserRound,
} from 'lucide-react';
import { Button, buttonClasses } from '../../components/Button';
import { FamilyNote } from '../../components/FamilyNote';
import { Sheet } from '../../components/Sheet';
import { canDialContact } from '../../lib/contact';
import { formatPhone, telHref } from '../../lib/format';
import { buildHelpMessage, fallbackDetail, fallbackHint } from '../../lib/messages';
import { canUseSystemShare, copyText, shareText } from '../../lib/share';
import type { ActionCard, ActionStep } from '../../types';

type Level = 1 | 2 | 3;

const HELP_STAGES: { value: Level; tag: string; label: string; icon: ReactNode }[] = [
  { value: 1, tag: 'L1', label: '轻提示', icon: <Lightbulb size={12} aria-hidden="true" /> },
  { value: 2, tag: 'L2', label: '详细说明', icon: <ListChecks size={12} aria-hidden="true" /> },
  { value: 3, tag: 'L3', label: '联系家人', icon: <Phone size={12} aria-hidden="true" /> },
];

interface HelpSheetProps {
  open: boolean;
  onClose: () => void;
  card: ActionCard;
  step: ActionStep;
  stepIndex: number;
}

export function HelpSheet({ open, onClose, card, step, stepIndex }: HelpSheetProps) {
  const [level, setLevel] = useState<Level>(1);
  const [status, setStatus] = useState<string | null>(null);
  const levelRef = useRef<HTMLSpanElement>(null);
  const focusOnNextLevel = useRef(false);
  const shareSupported = canUseSystemShare();

  useEffect(() => {
    if (open) {
      setLevel(1);
      setStatus(null);
    }
  }, [open, stepIndex]);

  useEffect(() => {
    if (!open) {
      focusOnNextLevel.current = false;
      return;
    }
    if (!focusOnNextLevel.current) {
      focusOnNextLevel.current = true;
      return;
    }
    const frame = requestAnimationFrame(() => levelRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [level, open]);

  const helpMessage = useMemo(
    () => buildHelpMessage(card, step, stepIndex),
    [card, step, stepIndex],
  );

  const handleCopy = async () => {
    const copied = await copyText(helpMessage);
    setStatus(
      copied
        ? '已复制求助消息，可以到微信里粘贴给家人。'
        : '复制失败，请长按上面的消息手动复制。',
    );
  };

  const handleShare = async () => {
    const result = await shareText('需要一点帮助', helpMessage);
    if (result === 'shared') setStatus('已打开系统分享。');
    else if (result === 'copied') setStatus('这台设备不支持系统分享，已复制求助消息。');
    else if (result === 'failed') setStatus('分享失败，请长按上面的消息手动复制。');
  };

  const contactName = card.contact.name.trim() || '家人';
  const canDial = canDialContact(card);
  const hasEnteredPhone = card.contact.phone.replace(/\D/g, '').length >= 5;

  const footer =
    level === 1 ? (
      <div className="space-y-2">
        <Button size="xl" block onClick={onClose} icon={<Check size={22} />}>
          我再去试试
        </Button>
        <Button
          variant="secondary"
          block
          onClick={() => {
            setLevel(2);
            setStatus(null);
          }}
          iconRight={<ArrowRight size={18} />}
        >
          给我点提示
        </Button>
      </div>
    ) : level === 2 ? (
      <div className="space-y-2">
        <Button size="xl" block onClick={onClose} icon={<Check size={22} />}>
          我再去试试
        </Button>
        <Button
          variant="secondary"
          block
          onClick={() => {
            setLevel(3);
            setStatus(null);
          }}
          icon={<UserRound size={18} />}
        >
          我需要帮助
        </Button>
        <Button
          variant="ghost"
          block
          onClick={() => {
            setLevel(1);
            setStatus(null);
          }}
          icon={<ArrowLeft size={17} />}
        >
          返回上一条提示
        </Button>
      </div>
    ) : (
      <div className="space-y-2">
        {canDial ? (
          <a
            href={telHref(card.contact.phone)}
            className={buttonClasses('primary', 'xl', true) + ' min-h-[76px] text-[23px]'}
          >
            <Phone size={22} aria-hidden="true" />
            给{contactName}打电话
          </a>
        ) : (
          <Button
            size="xl"
            block
            onClick={handleCopy}
            icon={<Copy size={21} />}
          >
            复制求助消息
          </Button>
        )}

        {canDial && shareSupported ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" block onClick={handleCopy} icon={<Copy size={17} />}>
              复制消息
            </Button>
            <Button variant="secondary" block onClick={handleShare} icon={<Share2 size={17} />}>
              系统分享
            </Button>
          </div>
        ) : null}

        {canDial && !shareSupported ? (
          <Button variant="secondary" block onClick={handleCopy} icon={<Copy size={17} />}>
            复制消息
          </Button>
        ) : null}

        {!canDial && shareSupported ? (
          <Button variant="secondary" block onClick={handleShare} icon={<Share2 size={17} />}>
            系统分享
          </Button>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="ghost"
            size="md"
            className="min-h-12"
            onClick={() => {
              setLevel(2);
              setStatus(null);
            }}
            icon={<ArrowLeft size={17} />}
          >
            返回上一条提示
          </Button>
          <Button
            variant="ghost"
            size="md"
            className="min-h-12"
            onClick={onClose}
          >
            回到这一步
          </Button>
        </div>
      </div>
    );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="遇到困难没关系"
      description="求助是聪明的办法，不是麻烦别人。一步一步来。"
      footer={footer}
    >
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between text-[13px] font-medium text-muted">
            <span>帮助会一层一层展开</span>
            <span
              ref={levelRef}
              tabIndex={-1}
              aria-live="polite"
              className="rounded-md px-1 outline-none focus-visible:ring-2 focus-visible:ring-green/40"
            >
              第 {level} 级，共 3 级
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={3}
            aria-valuenow={level}
            aria-label={`第 ${level} 级，共 3 级`}
            className="mt-3 grid grid-cols-3 gap-1.5"
          >
            {HELP_STAGES.map((stage) => {
              const done = stage.value < level;
              const active = stage.value === level;
              return (
                <div
                  key={stage.tag}
                  aria-hidden="true"
                  className={
                    'flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2.5 text-center transition-colors ' +
                    (active
                      ? 'border-amber-border bg-amber-soft text-amber shadow-sm ring-2 ring-amber/20'
                      : done
                        ? 'border-green/40 bg-green-soft/70 text-green-deep'
                        : 'border-progress-todo bg-surface text-muted')
                  }
                >
                  <span className="text-[11px] font-semibold tracking-wide">{stage.tag}</span>
                  <span className="inline-flex items-center gap-1 text-[12.5px] font-medium leading-none">
                    {done ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : stage.icon}
                    {stage.label}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-center text-[12.5px] text-muted">
            {level < 3 ? '这一级还不清楚，还有下一级可以求助。' : '最后一级：直接联系家人。'}
          </p>
        </div>

        {level === 1 ? (
          <>
            <FamilyNote
              label="这一步要做什么"
              icon={<ListChecks size={18} aria-hidden="true" />}
              aside={`第 ${stepIndex + 1} 步`}
            >
              <p className="text-[19px] font-semibold leading-snug text-ink">{step.title}</p>
              <p className="elder-copy mt-2 text-ink">{fallbackHint(step)}</p>
              {step.photo ? (
                <img
                  src={step.photo}
                  alt="照片提示"
                  className="mt-3 max-h-[42vh] w-full rounded-lg border border-line bg-paper object-contain"
                />
              ) : null}
            </FamilyNote>
            <p className="text-[15px] leading-relaxed text-muted">
              先按上面的说法试一次。还不行，就点「给我点提示」。
            </p>
          </>
        ) : null}

        {level === 2 ? (
          <>
            <FamilyNote
              label="再具体一点"
              icon={<Lightbulb size={18} aria-hidden="true" />}
              aside={`第 ${stepIndex + 1} 步`}
            >
              <p className="elder-copy text-ink">{fallbackDetail(step)}</p>
              {step.photo ? (
                <img
                  src={step.photo}
                  alt="照片提示"
                  className="mt-3 max-h-[42vh] w-full rounded-lg border border-line bg-paper object-contain"
                />
              ) : null}
            </FamilyNote>
            <p className="text-[15px] leading-relaxed text-muted">
              如果还是不方便，就点「我需要帮助」，把求助消息发给家人。不用一个人硬撑。
            </p>
          </>
        ) : null}

        {level === 3 ? (
          <>
            <FamilyNote
              label="可以联系"
              icon={<UserRound size={18} aria-hidden="true" />}
            >
              <p className="text-[25px] font-semibold text-ink">
                {contactName}
                {card.contact.relation ? (
                  <span className="ml-2 text-[17px] font-normal text-muted">
                    {card.contact.relation}
                  </span>
                ) : null}
              </p>
              <p className="mt-1 text-[20px] text-ink">
                {canDial
                  ? formatPhone(card.contact.phone)
                  : hasEnteredPhone
                    ? '示例号码，仅用于演示'
                    : '这张卡没有留下电话号码'}
              </p>
              {hasEnteredPhone && !canDial ? (
                <p className="mt-2 text-[14px] leading-relaxed text-muted">
                  示例卡或占位号码不会发起真实拨号，可以用下面的求助消息联系家人。
                </p>
              ) : null}
            </FamilyNote>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[14px] font-medium text-ink">
                <MessageCircleHeart size={16} className="text-muted" aria-hidden="true" />
                可以发给家人的求助消息
              </p>
              <p className="elder-subcopy rounded-xl border border-line bg-surface p-4 text-ink">
                {helpMessage}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">
                只包含卡片标题和当前步骤，不包含病历或联系方式。消息不会自动发送。
              </p>
            </div>

            {status ? (
              <p role="status" className="rounded-lg border border-line bg-surface px-3.5 py-3 text-[14px] font-medium text-green">
                {status}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </Sheet>
  );
}