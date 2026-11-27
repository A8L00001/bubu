import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ClipboardPaste,
  Footprints,
  LifeBuoy,
  Lightbulb,
  PenLine,
  Phone,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { PhoneDemo } from '../components/PhoneDemo';
import { Sheet } from '../components/Sheet';
import { decodeCardLink } from '../lib/cardLink';
import { cx } from '../lib/cx';
import { loadHomeRole, saveHomeRole, type HomeRole } from '../lib/role';
import { MAX_TEMPLATE_TEXT_LENGTH, parseTemplate } from '../lib/share';
import { importSharedCardWithStatus } from '../lib/storage';
import type { PortableCardSnapshot } from '../types';

function RoleEntry({
  role,
  primary,
  icon,
  title,
  description,
}: {
  role: HomeRole;
  primary: boolean;
  icon: ReactNode;
  title: ReactNode;
  description: ReactNode;
}) {
  return (
    <a
      href={role === 'child' ? '#/cards' : '#/elder'}
      onClick={() => saveHomeRole(role)}
      className={cx(
        'group flex min-h-[88px] items-center gap-4 rounded-card border p-4 shadow-sm transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper active:scale-[0.99] sm:p-5',
        primary
          ? 'border border-1.5 border-control-border bg-green text-white shadow-button hover:bg-green-deep'
          : 'border border-1.5 border-control-border bg-surface text-ink hover:-translate-y-0.5 hover:shadow-md',
      )}
    >
      <span
        className={cx(
          'grid h-12 w-12 shrink-0 place-items-center rounded-control',
          primary ? 'bg-surface/15 text-white' : 'bg-green-soft text-green',
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold leading-snug sm:text-[18px]">
          {title}
        </span>
        <span
          className={cx(
            'mt-1 block text-[15px] leading-relaxed',
            primary ? 'text-on-green' : 'text-muted',
          )}
        >
          {description}
        </span>
      </span>
      <ArrowRight
        size={19}
        className={cx(
          'shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1',
          primary ? 'text-white' : 'text-muted group-hover:text-green',
        )}
        aria-hidden="true"
      />
    </a>
  );
}

const HOW_IT_WORKS = [
  {
    icon: <PenLine size={20} aria-hidden="true" />,
    title: '子女提前写好每一步',
    description: '把一件外出的事拆成几步，写清提示和求助方式。',
  },
  {
    icon: <Footprints size={20} aria-hidden="true" />,
    title: '爸妈一屏一步自己完成',
    description: '大字大按钮，一次只看一件事，做完再下一步。',
  },
  {
    icon: <LifeBuoy size={20} aria-hidden="true" />,
    title: '卡住时逐级获得帮助',
    description: '先看一句提示，再看详细做法，最后才联系家人。',
    stairs: true,
  },
];

const HELP_LEVELS = [
  { tag: 'L1', label: '轻提示', icon: <Lightbulb size={12} aria-hidden="true" /> },
  { tag: 'L2', label: '详细说明', icon: <PenLine size={12} aria-hidden="true" /> },
  { tag: 'L3', label: '联系家人', icon: <Phone size={12} aria-hidden="true" /> },
];

const RECEIVE_PLACEHOLDER = `把家人发来的文字模板粘贴到这里，例如：

【步步卡 · 行动卡模板】
标题：去医院复诊
用途：……
准备：
- 医保卡或就诊卡
步骤：
1. 出门前检查随身物品
   提示：……`;

export function HomeView() {
  const [role] = useState<HomeRole | null>(() => loadHomeRole());
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiveText, setReceiveText] = useState('');
  const [receiveError, setReceiveError] = useState<string | null>(null);
  const primaryRole: HomeRole = role ?? 'child';

  const handleReceiveImport = () => {
    const trimmed = receiveText.trim();
    let snapshot: PortableCardSnapshot;
    const linkMatch = trimmed.match(/#\/import\?d=([A-Za-z0-9._-]+)/);
    if (linkMatch) {
      const result = decodeCardLink(linkMatch[1]);
      if (!result.ok) {
        setReceiveError(result.message);
        return;
      }
      snapshot = result.snapshot;
    } else {
      const result = parseTemplate(receiveText);
      if (!result.ok) {
        setReceiveError(result.error);
        return;
      }
      snapshot = {
        title: result.template.title,
        purpose: result.template.purpose,
        prepItems: result.template.prepItems,
        steps: result.template.steps,
        closing: result.template.closing,
      };
    }

    try {
      const { card, persisted } = importSharedCardWithStatus(snapshot, {
        keepInMemoryOnFailure: false,
      });
      if (!persisted) {
        setReceiveError('还没有保存到这台手机。请检查浏览器隐私设置后再试，粘贴的内容会保留。');
        return;
      }
      setReceiveOpen(false);
      setReceiveText('');
      setReceiveError(null);
      window.location.hash = `#/run/${card.id}`;
    } catch {
      setReceiveError('导入没有完成，可能是这台手机的存储空间不足。请稍后再试。');
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between gap-3 pt-6 sm:gap-4 sm:pt-8">
        <span className="sm:hidden">
          <Logo compact />
        </span>
        <span className="hidden sm:inline-flex">
          <Logo />
        </span>
        <nav className="flex items-center gap-2 sm:gap-5" aria-label="入口辅助">
          {role ? (
            <a
              href={role === 'elder' ? '#/elder' : '#/cards'}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-green/25 bg-green-soft/70 px-2.5 text-[12px] font-medium text-green-deep transition-colors hover:border-green/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 sm:px-3.5 sm:text-[13px]"
            >
              <span className="sm:hidden">继续上次</span>
              <span className="hidden sm:inline">
                继续上次：{role === 'elder' ? '长辈模式' : '子女模式'}
              </span>
              <ArrowRight size={14} className="hidden sm:block" aria-hidden="true" />
            </a>
          ) : null}
          <a
            href="#/elder"
            className="inline-flex min-h-11 items-center text-[13px] font-medium text-muted transition-colors hover:text-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 sm:text-[14px]"
          >
            看示例
          </a>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="inline-flex min-h-11 items-center text-[13px] font-medium text-muted transition-colors hover:text-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 sm:text-[14px]"
          >
            隐私说明
          </button>
        </nav>
      </header>

      <main className="rise flex flex-1 flex-col justify-center py-8 lg:justify-start lg:py-10">
        <div className="grid items-center gap-10 lg:min-h-[calc(100dvh-248px)] lg:grid-cols-[55fr_45fr] lg:gap-14">
          <div>
            <h1 className="text-balance text-[40px] font-semibold leading-[1.15] tracking-tight text-ink sm:text-[56px]">
              这次，
              <span className="relative inline font-extrabold tracking-[-0.02em] text-green">
                我自己来
                <svg
                  aria-hidden="true"
                  viewBox="0 0 200 12"
                  preserveAspectRatio="none"
                  fill="none"
                  className="absolute -bottom-2 left-0 h-[10px] w-full text-peach"
                >
                  <path
                    d="M3 8 C 40 4, 70 10, 105 7 S 160 4, 197 8"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-pretty text-[18px] leading-[1.8] text-muted sm:text-[19px]">
              <span className="whitespace-nowrap">不是替父母完成事情</span>，
              <span className="whitespace-nowrap">而是把一件小事</span>
              <span className="whitespace-nowrap">拆成一步一步</span>。
              <span className="whitespace-nowrap">子女提前写清楚</span>，
              <span className="whitespace-nowrap">父母在需要时获得恰当的帮助</span>，
              <span className="whitespace-nowrap">然后自己完成</span>。
            </p>

            <div className="stagger mt-7 grid gap-3 sm:mt-8">
              <RoleEntry
                role="child"
                primary={primaryRole === 'child'}
                icon={<PenLine size={22} aria-hidden="true" />}
                title="我是子女 · 给爸妈写一张卡"
                description={
                  <>
                    把复诊拆成几步，写清楚每一步和卡住时怎么求助。
                    <span className="whitespace-nowrap">大约 5 分钟写好</span>。
                  </>
                }
              />
              <RoleEntry
                role="elder"
                primary={primaryRole === 'elder'}
                icon={<Footprints size={22} aria-hidden="true" />}
                title={
                  <>
                    我是长辈 ·{' '}
                    <span className="whitespace-nowrap">开始今天要做的事</span>
                  </>
                }
                description="一屏一步，大字大按钮。卡住了，先看提示，再联系家人。"
              />
              <button
                type="button"
                onClick={() => {
                  setReceiveError(null);
                  setReceiveOpen(true);
                }}
                className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-1 text-[15px] font-medium text-green underline decoration-green/40 underline-offset-4 transition-colors hover:decoration-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
              >
                家人发给我一张卡
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="inline-flex items-center gap-1.5 text-[14px] text-muted">
                <Smartphone size={15} className="text-green" aria-hidden="true" />
                不需要账号，内容只留在这台手机
              </span>
              <span className="inline-flex items-center gap-1.5 text-[14px] text-muted">
                <ShieldCheck size={15} className="text-green" aria-hidden="true" />
                只做事务提醒，不提供医疗建议
              </span>
            </div>

            <a
              href="#/elder"
              className="group mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-[16px] font-medium text-green underline decoration-green/40 underline-offset-4 transition-colors hover:decoration-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
            >
              先看看示例卡片：独立完成复诊报到
              <ArrowRight
                size={16}
                className="transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </a>
          </div>

          <div className="mx-auto w-full max-w-[340px] lg:mx-0 lg:ml-auto">
            <PhoneDemo />
          </div>
        </div>

        <section aria-label="三步看懂" className="mt-10 lg:mt-12">
          <h2 className="text-[14px] font-medium text-muted">30 秒看懂</h2>
          <ol className="stagger mt-3 grid gap-3 sm:grid-cols-3 sm:gap-4">
            {HOW_IT_WORKS.map((item, index) => (
              <li
                key={item.title}
                className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-green-soft text-green">
                    {item.icon}
                  </span>
                  <span className="text-[13px] font-medium tabular-nums text-muted">
                    第 {index + 1} 步
                  </span>
                </div>
                <p className="mt-3 text-[20px] font-semibold leading-snug text-ink">{item.title}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{item.description}</p>
                {item.stairs ? (
                  <div className="mt-4 flex items-end gap-1.5" aria-hidden="true">
                    {HELP_LEVELS.map((level, levelIndex) => (
                      <span
                        key={level.tag}
                        className="flex flex-1 flex-col items-center justify-end gap-1 rounded-xl border border-amber-line bg-amber-soft px-1.5 pb-1.5 text-amber"
                        style={{ height: `${44 + levelIndex * 14}px` }}
                      >
                        <span className="text-[10.5px] font-semibold tracking-wide">
                          {level.tag}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium leading-none">
                          {level.icon}
                          {level.label}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="pb-6 pt-4 text-center text-[13px] text-muted">
        一步一步，自己也能办成。
      </footer>

      <Sheet
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title="隐私说明"
        description="这个应用怎么处理你的内容"
      >
        <ul className="space-y-3 text-[15px] leading-relaxed text-ink">
          <li className="flex gap-2.5">
            <Smartphone size={17} className="mt-1 shrink-0 text-green" aria-hidden="true" />
            所有内容只保存在这台手机的浏览器里。没有账号，不上传，也没有统计埋点。
          </li>
          <li className="flex gap-2.5">
            <ShieldCheck size={17} className="mt-1 shrink-0 text-green" aria-hidden="true" />
            分享模板会自动遮蔽疑似电话和证件号；照片、地点、时间和联系人不会进入分享内容。
          </li>
          <li className="flex gap-2.5">
            <LifeBuoy size={17} className="mt-1 shrink-0 text-green" aria-hidden="true" />
            只做事务提醒，不提供医疗建议；「完成」由使用者自己确认，示例中的医院、联系人和号码都是虚构的。
          </li>
        </ul>
      </Sheet>

      <Sheet
        open={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        title="家人发给我一张卡"
        description="把家人发来的文字模板粘贴进来，就能收下这张卡。"
        footer={
          <Button
            block
            onClick={handleReceiveImport}
            disabled={!receiveText.trim()}
            icon={<ClipboardPaste size={18} />}
          >
            导入
          </Button>
        }
      >
        <div className="space-y-3">
          <label htmlFor="receive-input" className="block text-[15px] font-medium text-ink">
            模板内容
          </label>
          <textarea
            id="receive-input"
            value={receiveText}
            onChange={(event) => {
              setReceiveText(event.target.value);
              if (receiveError) setReceiveError(null);
            }}
            rows={8}
            maxLength={MAX_TEMPLATE_TEXT_LENGTH}
            placeholder={RECEIVE_PLACEHOLDER}
            className="w-full rounded-xl border border-1.5 border-control-border bg-surface px-4 py-3 text-[17px] leading-relaxed text-ink placeholder:text-muted/50 focus:border-green focus:outline-none focus:ring-2 focus:ring-green/20"
          />
          {receiveError ? (
            <p
              role="alert"
              className="rounded-xl border border-line bg-note px-3.5 py-3 text-[15px] leading-relaxed text-ink"
            >
              {receiveError}
            </p>
          ) : null}
          <p className="text-[13px] leading-relaxed text-muted">
            也可以直接粘贴家人发来的手机链接。导入只会生成文字内容，地点和联系人可以之后请家人补充。
          </p>
        </div>
      </Sheet>
    </div>
  );
}