import { ArrowLeft, SearchX } from 'lucide-react';
import { Button } from './Button';

export function MissingCard({
  navigate,
  title = '找不到这张行动卡',
  message = '它可能已经被删除，或者这个链接来自另一台设备。',
}: {
  navigate: (path: string) => void;
  title?: string;
  message?: string;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-5 py-10">
      <SearchX size={24} className="text-muted" aria-hidden="true" />
      <h1 className="mt-4 text-[26px] font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-[17px] leading-relaxed text-muted">{message}</p>
      <p className="mt-1 text-[15px] leading-relaxed text-muted">
        行动卡只保存在创建它的这台设备上，不会自动同步。
      </p>
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <Button onClick={() => navigate('/elder')} icon={<ArrowLeft size={18} />}>
          回到长辈模式
        </Button>
        <Button variant="secondary" onClick={() => navigate('/')}>
          回到首页
        </Button>
      </div>
    </div>
  );
}