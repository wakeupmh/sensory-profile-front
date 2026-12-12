import React, { useRef, useState } from 'react';
import { Flex, Box } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { borders, colors, radii, spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import GumroadInput from '../design-system/GumroadInput';
import { GumroadText } from '../design-system/GumroadHeading';

interface SignaturePadInputProps {
  value: string;
  onChange: (value: string) => void;
  fieldLabel: string;
}

const SignaturePadInput: React.FC<SignaturePadInputProps> = ({ value, onChange, fieldLabel }) => {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [mode, setMode] = useState<'draw' | 'type'>(() =>
    value && !value.startsWith('data:image/') ? 'type' : 'draw',
  );

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getCoords(e);
    ctx.strokeStyle = '#0A0A1A';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange('');
  };

  return (
    <Box>
      <Flex justify="between" align="center" mb="2" wrap="wrap" gap="2">
        <GumroadText level="caption" as="span" color={colors['ink-muted']}>
          {t('smartForms.signature.hint')}
        </GumroadText>
        <Flex gap="2">
          <GumroadButton
            variant={mode === 'draw' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setMode('draw')}
            style={{ height: '30px', padding: '0 12px', fontSize: '12px' }}
          >
            {t('smartForms.signature.drawMode')}
          </GumroadButton>
          <GumroadButton
            variant={mode === 'type' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setMode('type')}
            style={{ height: '30px', padding: '0 12px', fontSize: '12px' }}
          >
            {t('smartForms.signature.typeMode')}
          </GumroadButton>
        </Flex>
      </Flex>

      {mode === 'draw' ? (
        <Box>
          <div
            className="paper-surface"
            style={{
              border: borders.default,
              borderRadius: radii.md,
              backgroundColor: '#FFFFFF',
              overflow: 'hidden',
              touchAction: 'none',
            }}
          >
            <canvas
              ref={canvasRef}
              width={520}
              height={140}
              aria-label={fieldLabel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ width: '100%', height: '130px', display: 'block', cursor: 'crosshair' }}
            />
          </div>
          <Flex justify="between" align="center" mt="2">
            <GumroadText level="caption" as="span" color={colors['ink-muted']}>
              {value.startsWith('data:image/') ? t('smartForms.signature.captured') : t('smartForms.signature.empty')}
            </GumroadText>
            <GumroadButton variant="ghost" size="sm" onClick={clearCanvas} style={{ height: '30px' }}>
              {t('smartForms.signature.clear')}
            </GumroadButton>
          </Flex>
        </Box>
      ) : (
        <Box style={{ marginTop: spacing.xs }}>
          <GumroadInput
            placeholder={t('smartForms.signature.typePlaceholder')}
            value={value.startsWith('data:image/') ? '' : value}
            onChange={(e) => onChange(e.target.value)}
          />
        </Box>
      )}
    </Box>
  );
};

export default SignaturePadInput;
