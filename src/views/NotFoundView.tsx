import { ArrowLeft } from 'lucide-react';
import { Button } from '../components/Button';

export function NotFoundView({ navigate }: { navigate: (path: string) => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center px-5 py-10">
      <p className="text-[13px] font-medium text-green">页面走丢了</p>
      <h1 className="mt-2 text-[28px] font-semibold text-ink">没有找到这个页面</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-muted">
        回到入口重新选择身份，或者直接打开行动卡列表。
      </p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <Button onClick={() => navigate('/')} icon={<ArrowLeft size={18} />}>
          回到入口
        </Button>
        <Button variant="secondary" onClick={() => navigate('/cards')}>
          打开行动卡列表
        </Button>
      </div>
    </div>
  );
}