import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { Button } from '../components/Button';
import { decodeCardLink } from '../lib/cardLink';
import { importSharedCardWithStatus } from '../lib/storage';

interface ImportCardViewProps {
  data?: string;
  navigate: (path: string) => void;
}

export function ImportCardView({ data, navigate }: ImportCardViewProps) {
  const result = useMemo(() => decodeCardLink(data), [data]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const handleImport = () => {
    if (!result.ok || importing) return;
    setImporting(true);
    setImportError(null);
    try {
      const { card, persisted } = importSharedCardWithStatus(result.snapshot, {
        keepInMemoryOnFailure: false,
      });
      if (!persisted) {
        setImportError('导入没有完成：这台手机不允许长期保存数据，关闭页面后内容会丢失。请检查隐私设置后再试。');
        setImporting(false);
        return;
      }
      navigate(`/run/${card.id}`);
    } catch {
      setImportError('导入没有完成，可能是这台手机的存储空间不足。请稍后再试。');
      setImporting(false);
    }
  };

  if (!result.ok) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-5 py-10 sm:px-6">
        <AlertTriangle size={24} className="text-amber" aria-hidden="true" />
        <p className="mt-4 text-[13px] font-medium text-green">跨设备导入</p>
        <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-ink">这个链接暂时打不开</h1>
        <p role="alert" className="mt-3 text-[17px] leading-relaxed text-muted">
          {result.message}
        </p>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          你也可以请家人在行动卡列表里改用「文字模板」，把步骤文字发给你。
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Button onClick={() => navigate('/cards')} icon={<Download size={18} />}>
            打开行动卡列表
          </Button>
          <Button variant="secondary" onClick={() => navigate('/')}>
            回到入口
          </Button>
        </div>
      </div>
    );
  }

  const { snapshot } = result;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-5 py-10 sm:px-6">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg pr-3 text-[15px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green/40"
      >
        <ArrowLeft size={18} aria-hidden="true" />
        返回入口
      </button>

      <header className="mt-6">
        <p className="text-[14px] font-medium text-green">家人发来的行动卡</p>
        <h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
          家人给你发来一张卡
        </h1>
      </header>

      <div className="mt-6 rounded-card border border-line bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 className="text-[22px] font-semibold leading-snug text-ink">{snapshot.title}</h2>
          <span aria-hidden="true" className="text-[16px] text-muted">·</span>
          <span className="text-[16px] tabular-nums text-muted">共 {snapshot.steps.length} 步</span>
        </div>
        {snapshot.purpose ? (
          <p className="mt-2 text-[17px] leading-relaxed text-muted">{snapshot.purpose}</p>
        ) : null}
      </div>

      <div className="mt-4 flex gap-3 rounded-xl border border-green/20 bg-green-tint p-4">
        <Smartphone size={20} className="mt-0.5 shrink-0 text-green" aria-hidden="true" />
        <p className="text-[15px] leading-relaxed text-ink">
          链接没有包含照片、地点、预约时间、联系人电话和完成记录，收下后可以请家人补充。
        </p>
      </div>

      {importError ? (
        <p role="alert" className="mt-4 rounded-xl border border-rose-line bg-rose-soft px-3.5 py-3 text-[14px] text-rose">
          {importError}
        </p>
      ) : null}

      <div className="mt-6 space-y-2.5">
        <Button
          size="xl"
          block
          className="min-h-[72px]"
          onClick={handleImport}
          disabled={importing}
          icon={<Download size={21} />}
        >
          收下，开始
        </Button>
        <Button variant="secondary" size="lg" block onClick={() => navigate('/')} disabled={importing}>
          先不要
        </Button>
      </div>

      <div className="mt-5 flex gap-2.5 text-[13px] leading-relaxed text-muted">
        <ShieldCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          链接不是加密，拿到链接的人都能查看这些步骤。只有点击「收下，开始」才会保存到本机，导入后进度只保存在本机，不会和家人的手机实时同步。
        </p>
      </div>
    </div>
  );
}