import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileText,
  Link2,
  Share2,
} from 'lucide-react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import {
  buildPortableCard,
  createCardLink,
  serializePortableCard,
} from '../../lib/cardLink';
import { SENSITIVE_KIND_LABELS } from '../../lib/sensitive';
import {
  buildSharedTemplate,
  canUseSystemShare,
  copyText,
  downloadTextFile,
  serializeTemplate,
  shareText,
  templateFileName,
} from '../../lib/share';
import type { ActionCard } from '../../types';

interface ShareTemplateSheetProps {
  card: ActionCard;
  open: boolean;
  onClose: () => void;
}

type ShareMode = 'link' | 'text';

export function ShareTemplateSheet({ card, open, onClose }: ShareTemplateSheetProps) {
  const toast = useToast();
  const [mode, setMode] = useState<ShareMode>('link');
  const [confirmedPrivacy, setConfirmedPrivacy] = useState(false);
  const [confirmedNoMedical, setConfirmedNoMedical] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const linkTabRef = useRef<HTMLButtonElement>(null);
  const textTabRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      setMode('link');
      setConfirmedPrivacy(false);
      setConfirmedNoMedical(false);
      setStatus(null);
    }
  }, [open]);

  const { snapshot, sensitiveHits } = useMemo(() => buildPortableCard(card), [card]);
  const portableText = useMemo(() => serializePortableCard(snapshot), [snapshot]);
  const baseUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}`;
  }, []);
  const linkResult = useMemo(
    () => createCardLink(snapshot, baseUrl),
    [snapshot, baseUrl],
  );

  const { template, redactedCount } = useMemo(
    () => buildSharedTemplate(card),
    [card, open],
  );
  const templateText = useMemo(() => serializeTemplate(template), [template]);

  const confirmed = confirmedPrivacy && confirmedNoMedical;
  const sensitiveTotal = sensitiveHits.reduce((total, hit) => total + hit.count, 0);
  const linkReady = confirmed && linkResult.ok && sensitiveTotal === 0;
  const textReady = confirmed;
  const shareSupported = canUseSystemShare();

  const switchMode = (next: ShareMode) => {
    setMode(next);
    setStatus(null);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs: ShareMode[] = ['link', 'text'];
    const currentIndex = tabs.indexOf(mode);
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const next = tabs[nextIndex];
    switchMode(next);
    (next === 'link' ? linkTabRef : textTabRef).current?.focus();
  };

  const handleCopyLink = async () => {
    if (!linkResult.ok) return;
    const copied = await copyText(linkResult.url);
    setStatus(
      copied
        ? '链接已复制。对方打开后需要先确认导入，两边的进度不会同步。'
        : '复制失败，请长按上面的链接手动复制。',
    );
    toast(copied ? '行动卡链接已复制' : '复制失败，请长按链接手动复制');
  };

  const handleShareLink = async () => {
    if (!linkResult.ok) return;
    const result = await shareText('行动卡链接', linkResult.url);
    if (result === 'shared') setStatus('已打开系统分享。');
    else if (result === 'copied') setStatus('这台设备不支持系统分享，已复制链接。');
    else if (result === 'failed') setStatus('分享失败，请长按上面的链接手动复制。');
  };

  const handleCopyTemplate = async () => {
    const copied = await copyText(templateText);
    setStatus(copied ? '已复制模板，可以粘贴到微信发出去。' : '复制失败，请长按上方文字手动复制。');
    toast(copied ? '模板已复制' : '复制失败，请长按文本手动复制');
  };

  const handleShareTemplate = async () => {
    const result = await shareText('行动卡模板', templateText);
    if (result === 'shared') setStatus('已打开系统分享。');
    else if (result === 'copied') setStatus('这台设备不支持系统分享，已复制模板。');
    else if (result === 'failed') setStatus('分享失败，请长按上方文字手动复制。');
  };

  const handleExport = () => {
    const saved = downloadTextFile(templateText, templateFileName(template.title));
    setStatus(
      saved
        ? '已导出为文本文件，可以自己发给家人。'
        : '导出失败，请复制上方文字后自行保存。',
    );
  };

  const footer =
    mode === 'link' ? (
      <div className="space-y-2">
        <Button
          block
          onClick={handleCopyLink}
          disabled={!linkReady}
          icon={<Link2 size={18} />}
        >
          复制手机链接
        </Button>
        {shareSupported ? (
          <Button
            block
            variant="secondary"
            onClick={handleShareLink}
            disabled={!linkReady}
            icon={<Share2 size={17} />}
          >
            系统分享链接
          </Button>
        ) : null}
      </div>
    ) : (
      <div className="space-y-2">
        <Button block onClick={handleCopyTemplate} disabled={!textReady} icon={<Check size={18} />}>
          复制模板
        </Button>
        <div className={shareSupported ? 'grid grid-cols-2 gap-2' : ''}>
          <Button
            block
            variant="secondary"
            onClick={handleExport}
            disabled={!textReady}
            icon={<Download size={17} />}
          >
            保存为文件
          </Button>
          {shareSupported ? (
            <Button
              block
              variant="secondary"
              onClick={handleShareTemplate}
              disabled={!textReady}
              icon={<Share2 size={17} />}
            >
              系统分享
            </Button>
          ) : null}
        </div>
      </div>
    );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="分享行动卡"
      description="只分享做法，不包含照片、地点、时间、联系人和完成记录。"
      footer={footer}
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="分享方式"
          className="flex gap-5 border-b border-line"
          onKeyDown={handleTabKeyDown}
        >
          <button
            ref={linkTabRef}
            type="button"
            role="tab"
            id="share-tab-link"
            aria-selected={mode === 'link'}
            aria-controls="share-panel-link"
            tabIndex={mode === 'link' ? 0 : -1}
            onClick={() => switchMode('link')}
            className={
              '-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 ' +
              (mode === 'link'
                ? 'border-green text-ink'
                : 'border-transparent text-muted hover:text-ink')
            }
          >
            <Link2 size={16} aria-hidden="true" />
            手机链接
          </button>
          <button
            ref={textTabRef}
            type="button"
            role="tab"
            id="share-tab-text"
            aria-selected={mode === 'text'}
            aria-controls="share-panel-text"
            tabIndex={mode === 'text' ? 0 : -1}
            onClick={() => switchMode('text')}
            className={
              '-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40 ' +
              (mode === 'text'
                ? 'border-green text-ink'
                : 'border-transparent text-muted hover:text-ink')
            }
          >
            <FileText size={16} aria-hidden="true" />
            文字模板
          </button>
        </div>

        {mode === 'link' ? (
          <div
            role="tabpanel"
            id="share-panel-link"
            aria-labelledby="share-tab-link"
            className="space-y-4"
          >
            <div className="rounded-xl border border-green/20 bg-green-tint p-4 text-[14px] leading-relaxed text-ink">
              <p>链接适合发给另一部手机，对方确认后可以导入并直接使用长辈模式。</p>
              <p className="mt-2 text-[13px] text-muted">
                链接只写在网址的 # 片段里，不会上传到服务器；它也不是加密，拿到链接的人都能查看内容。
              </p>
            </div>

            <div>
              <p className="mb-2 text-[14px] font-medium text-ink">链接中包含的完整内容</p>
              <pre
                aria-label="链接中包含的完整内容"
                className="whitespace-pre-wrap break-words rounded-xl border border-line bg-surface p-4 text-[14px] leading-[1.75] text-ink"
              >
                {portableText}
              </pre>
            </div>

            <div className="rounded-xl border border-line bg-surface px-4 py-3 text-[13px] leading-relaxed text-muted">
              不会包含：照片、地点、预约时间、联系人、电话号码、完成记录、困难标记和医疗信息。导入后是另一方手机上的独立副本，进度不会实时同步。
            </div>

            {sensitiveTotal > 0 ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-line bg-rose-soft p-4 text-[14px] leading-relaxed text-rose"
              >
                <p className="flex items-start gap-2 font-medium">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  发现 {sensitiveTotal} 处疑似敏感信息，已停用手机链接。
                </p>
                <p className="mt-2">
                  {sensitiveHits
                    .map((hit) => `${SENSITIVE_KIND_LABELS[hit.kind]} ${hit.count} 处`)
                    .join('、')}
                  。请回到编辑页删除这些内容，或改用文字模板（会自动隐藏常见号码和邮箱）。
                </p>
              </div>
            ) : null}

            {sensitiveTotal === 0 ? (
              linkResult.ok ? (
                <div>
                  <label htmlFor="share-link-url" className="mb-2 block text-[14px] font-medium text-ink">
                    行动卡链接
                  </label>
                  <textarea
                    id="share-link-url"
                    readOnly
                    rows={3}
                    value={linkResult.url}
                    onFocus={(event) => event.currentTarget.select()}
                    className="w-full resize-none break-all rounded-xl border border-line bg-surface px-3.5 py-3 font-mono text-[12px] leading-relaxed text-muted focus:border-green focus:outline-none focus:ring-2 focus:ring-green/20"
                  />
                  <p className="mt-1.5 text-[12px] text-muted">
                    共 {linkResult.url.length} 个字符。发送前请确认对方能收到完整链接。
                  </p>
                </div>
              ) : (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-line bg-amber-soft/60 p-4 text-[14px] leading-relaxed text-amber"
                >
                  <p>{linkResult.message}</p>
                  <button
                    type="button"
                    onClick={() => switchMode('text')}
                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg font-medium text-amber underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/40"
                  >
                    <FileText size={16} aria-hidden="true" />
                    改用文字模板
                  </button>
                </div>
              )
            ) : null}

            <p className="text-[13px] leading-relaxed text-muted">
              自动检查只能发现常见电话、座机、证件号和邮箱格式，不能保证识别地址、姓名、病情等全部信息。请自己完整检查上面的内容。
            </p>
          </div>
        ) : (
          <div
            role="tabpanel"
            id="share-panel-text"
            aria-labelledby="share-tab-text"
            className="space-y-4"
          >
            <div className="rounded-xl border border-green/20 bg-green-tint p-4 text-[14px] leading-relaxed text-ink">
              <p>文字模板适合粘贴到聊天里，对方可以按自己的情况修改。</p>
              <p className="mt-2 text-[13px] text-muted">
                复制或导出的都是可读文本，由你自己决定发给谁。照片只保存在本机，不会出现在文本或导出文件里。
              </p>
            </div>

            <div>
              <p className="mb-2 text-[14px] font-medium text-ink">分享内容预览</p>
              <pre className="whitespace-pre-wrap break-words rounded-xl border border-line bg-surface p-4 text-[14px] leading-[1.75] text-ink">
                {templateText}
              </pre>
            </div>

            {redactedCount > 0 ? (
              <div className="rounded-xl border border-amber-line bg-amber-soft/60 p-4 text-[14px] leading-relaxed text-amber">
                已在分享内容中自动隐藏 {redactedCount} 处疑似电话、证件号或邮箱。发送前仍请再检查一遍。
              </div>
            ) : null}
          </div>
        )}

        <fieldset className="space-y-3 rounded-xl border border-line bg-surface p-4">
          <legend className="px-1 text-[14px] font-medium text-ink">分享前，请确认</legend>
          <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-ink">
            <input
              type="checkbox"
              checked={confirmedPrivacy}
              onChange={(event) => setConfirmedPrivacy(event.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-green"
            />
            分享内容里没有真实姓名、详细地址、电话等个人信息
          </label>
          <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-ink">
            <input
              type="checkbox"
              checked={confirmedNoMedical}
              onChange={(event) => setConfirmedNoMedical(event.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-green"
            />
            分享内容里没有病情、诊断、检查结果或用药等医疗信息
          </label>
        </fieldset>

        {status ? (
          <p role="status" className="rounded-lg border border-line bg-surface px-3.5 py-3 text-[14px] font-medium text-green">
            {status}
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}