import { useEffect, useState, type ReactNode } from 'react';
import { ToastProvider } from './components/Toast';
import { useHashRoute } from './hooks/useHashRoute';
import type { Route } from './lib/router';
import { isStorageAvailable } from './lib/storage';
import { ChildCardsView } from './views/ChildCardsView';
import { ChildEditorView } from './views/ChildEditorView';
import { ElderPickerView } from './views/ElderPickerView';
import { HomeView } from './views/HomeView';
import { ImportCardView } from './views/ImportCardView';
import { NotFoundView } from './views/NotFoundView';
import { RunDoneView } from './views/RunDoneView';
import { RunIntroView } from './views/RunIntroView';
import { RunStepView } from './views/RunStepView';

function titleFor(route: Route): string {
  switch (route.name) {
    case 'home':
      return '一步一步，自己也能办成';
    case 'cards':
      return '行动卡 · 子女准备';
    case 'card-new':
      return '新建行动卡';
    case 'card-edit':
      return '编辑行动卡';
    case 'card-import':
      return '导入行动卡';
    case 'elder':
      return '今天要做哪件事';
    case 'run-intro':
      return '准备好了吗';
    case 'run-step':
      return `第 ${route.index + 1} 步`;
    case 'run-done':
      return '完成啦';
    default:
      return '页面未找到';
  }
}

export default function App() {
  const [route, navigate] = useHashRoute();
  const [storageAvailable] = useState(() => isStorageAvailable());

  useEffect(() => {
    document.title = `${titleFor(route)} · 这次我自己来`;
    const frame = window.requestAnimationFrame(() => window.scrollTo(0, 0));
    return () => window.cancelAnimationFrame(frame);
  }, [route]);

  let view: ReactNode;
  switch (route.name) {
    case 'home':
      view = <HomeView />;
      break;
    case 'cards':
      view = <ChildCardsView navigate={navigate} />;
      break;
    case 'card-new':
      view = <ChildEditorView key="new-card" navigate={navigate} />;
      break;
    case 'card-edit':
      view = <ChildEditorView key={`edit:${route.id}`} cardId={route.id} navigate={navigate} />;
      break;
    case 'card-import':
      view = <ImportCardView key={`import:${route.data ?? ''}`} data={route.data} navigate={navigate} />;
      break;
    case 'elder':
      view = <ElderPickerView navigate={navigate} />;
      break;
    case 'run-intro':
      view = <RunIntroView key={route.id} cardId={route.id} navigate={navigate} />;
      break;
    case 'run-step':
      // Keep one instance across steps, but never reuse it for a different card.
      view = <RunStepView key={route.id} cardId={route.id} index={route.index} navigate={navigate} />;
      break;
    case 'run-done':
      view = (
        <RunDoneView
          key={`${route.id}:${route.recordId ?? ''}`}
          cardId={route.id}
          recordId={route.recordId}
          navigate={navigate}
        />
      );
      break;
    default:
      view = <NotFoundView navigate={navigate} />;
  }

  return (
    <ToastProvider>
      {storageAvailable ? null : (
        <div
          role="alert"
          className="border-b border-amber-line bg-amber-soft px-5 py-3 text-center text-[13px] leading-relaxed text-amber sm:px-6"
        >
          当前浏览器不允许长期保存数据。页面还能继续使用，但刷新或关闭后可能丢失，请检查隐私设置。
        </div>
      )}
      {view}
    </ToastProvider>
  );
}