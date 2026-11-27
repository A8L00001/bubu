import { useState } from 'react';
import { ClipboardPaste } from 'lucide-react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { newId } from '../../lib/id';
import { parseTemplate, MAX_TEMPLATE_TEXT_LENGTH } from '../../lib/share';
import { saveCardWithStatus } from '../../lib/storage';
import type { ActionCard } from '../../types';

interface ImportTemplateSheetProps {
  open: boolean;
  onClose: () => void;
  onImported: (cardId: string) => void;
}

const PLACEHOLDER = `把家人发来的模板粘贴到这里，例如：

【这次我自己来 · 行动卡模板】
标题：去医院复诊
用途：……
准备：
- 医保卡或就诊卡
步骤：
1. 出门前检查随身物品
   提示：……`;

export function ImportTemplateSheet({ open, onClose, onImported }: ImportTemplateSheetProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleImport = () => {
    const result = parseTemplate(text);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    const now = Date.now();
    const card: ActionCard = {
      version: 1,
      id: newId(),
      title: result.template.title,
      purpose: result.template.purpose,
      destination: '',
      dateText: '',
      estimatedMinutes: null,
      prepItems: result.template.prepItems,
      steps: result.template.steps.map((step) => ({ ...step, id: newId('s') })),
      contact: { name: '', relation: '', phone: '' },
      closing: result.template.closing,
      createdAt: now,
      updatedAt: now,
    };

    const { persisted } = saveCardWithStatus(card, { keepInMemoryOnFailure: false });
    if (!persisted) {
      setError('模板还没有保存到本机。请检查浏览器隐私设置或存储空间后重试，粘贴内容会保留。');
      return;
    }
    setText('');
    setError(null);
    onImported(card.id);
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={handleClose}
      title="导入行动卡模板"
      description="从家人那里收到的模板文本，可以直接粘贴进来。"
      footer={
        <Button block onClick={handleImport} disabled={!text.trim()} icon={<ClipboardPaste size={18} />}>
          导入并继续编辑
        </Button>
      }
    >
      <div className="space-y-4">
        <label htmlFor="template-input" className="block text-[15px] font-medium text-ink">
          模板内容
        </label>
        <textarea
          id="template-input"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (error) setError(null);
          }}
          rows={10}
          maxLength={MAX_TEMPLATE_TEXT_LENGTH}
          placeholder={PLACEHOLDER}
          className="w-full rounded-xl border border-1.5 border-control-border bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-muted/50 focus:border-green focus:outline-none focus:ring-2 focus:ring-green/20"
        />
        {error ? (
          <p role="alert" className="rounded-xl border border-rose-line bg-rose-soft px-3.5 py-3 text-[14px] text-rose">
            {error}
          </p>
        ) : null}
        <p className="text-[13px] leading-relaxed text-muted">
          导入只会生成文字内容。地点、时间和联系人需要你自己补充；模板里的内容仅作事务提醒。
        </p>
      </div>
    </Sheet>
  );
}