import { useState, type ReactNode } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookIcon,
  Badge,
  Button,
  CheckIcon,
  CrossIcon,
  GearIcon,
  GlassPanel,
  IconButton,
  LockedOverlay,
  MicActiveIcon,
  MicIcon,
  Modal,
  PlayIcon,
  ProgressBar,
  RefreshIcon,
  ScrollArea,
  SegmentedTabs,
  ShuffleIcon,
  SkipIcon,
  Spinner,
  SplitPane,
  Toggle,
  Tooltip,
  VolumeIcon,
  LockIcon,
  useToast,
} from './index';
import s from './design.module.css';

/** Development-only showcase (route /#/__design). Strings are English on purpose: it is never shipped. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <GlassPanel>
      <h2 className={s.h2}>{title}</h2>
      {children}
    </GlassPanel>
  );
}

const ICON_LIST = [
  PlayIcon,
  LockIcon,
  MicIcon,
  MicActiveIcon,
  CheckIcon,
  CrossIcon,
  GearIcon,
  BookIcon,
  ShuffleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  VolumeIcon,
  SkipIcon,
  RefreshIcon,
];

function PaneDemo({ title, lines }: { title: string; lines: number }) {
  return (
    <GlassPanel className={s.paneDemo} padding="none" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <ScrollArea style={{ padding: 16, flex: 1 }}>
        <h3 style={{ marginTop: 0 }}>{title}</h3>
        {Array.from({ length: lines }, (_, i) => (
          <p key={i} style={{ color: 'var(--text-2)' }}>
            Only this pane scrolls. Line {i + 1}: I <span className={s.grammar}>used to</span>{' '}
            <span className={s.vocab}>commute</span> by <span className={s.annot}>motorbike</span>.
          </p>
        ))}
      </ScrollArea>
    </GlassPanel>
  );
}

export default function DesignPage() {
  const toast = useToast();
  const [modal, setModal] = useState(false);
  const [locked, setLocked] = useState(true);
  const [on, setOn] = useState(true);
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a');
  const [progress, setProgress] = useState(40);

  return (
    <ScrollArea style={{ height: '100%' }}>
      <div className={s.showcase}>
        <Section title="Buttons">
          <div className={s.row}>
            <Button variant="primary" icon={<PlayIcon size={16} />}>
              Primary
            </Button>
            <Button>Secondary</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="primary" loading>
              Loading
            </Button>
            <Button variant="primary" disabled>
              Disabled
            </Button>
            <Button variant="primary" size="s">
              Small
            </Button>
            <Button variant="primary" size="l">
              Large
            </Button>
            <IconButton label="Settings">
              <GearIcon />
            </IconButton>
          </div>
        </Section>

        <Section title="Icons">
          <div className={s.row}>
            {ICON_LIST.map((Icon, i) => (
              <Icon key={i} size={28} />
            ))}
          </div>
        </Section>

        <Section title="Markup colours">
          <p style={{ margin: 0 }}>
            I <span className={s.grammar}>used to</span> <span className={s.vocab}>commute</span> by{' '}
            <span className={s.annot}>motorbike</span>.
          </p>
        </Section>

        <Section title="Toggle, tabs, badges, progress, spinner, tooltip">
          <div className={s.row}>
            <Toggle checked={on} onChange={setOn} label="Toggle" />
            <SegmentedTabs
              label="Demo tabs"
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'a', label: 'One' },
                { id: 'b', label: 'Two' },
                { id: 'c', label: 'Three' },
              ]}
            />
            <Badge>Neutral</Badge>
            <Badge tone="aqua">Aqua</Badge>
            <Badge tone="success">Success</Badge>
            <Badge tone="gold">Gold</Badge>
            <Badge tone="danger">Danger</Badge>
            <Spinner size={28} label="Loading" />
            <Tooltip text="I am a tooltip">
              <Button size="s">Hover or focus me</Button>
            </Tooltip>
          </div>
          <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
            <ProgressBar value={progress} label="Demo progress" />
            <div className={s.row}>
              <Button size="s" onClick={() => setProgress(p => Math.max(0, p - 10))}>
                −10
              </Button>
              <Button size="s" onClick={() => setProgress(p => Math.min(100, p + 10))}>
                +10
              </Button>
            </div>
          </div>
        </Section>

        <Section title="Modal, toast, locked overlay">
          <div className={s.row}>
            <Button variant="primary" onClick={() => setModal(true)}>
              Open modal
            </Button>
            <Button onClick={() => toast.show('Saved', 'success')}>Success toast</Button>
            <Button onClick={() => toast.show('Something failed', 'error')}>Error toast</Button>
            <Button onClick={() => toast.show('Just so you know')}>Info toast</Button>
            <Toggle checked={locked} onChange={setLocked} label="Locked" />
          </div>
          <LockedOverlay locked={locked} message="Finish lesson 1 first" style={{ marginTop: 16, height: 120 }}>
            <GlassPanel style={{ height: '100%' }}>
              <Button variant="primary">I keep my layout space</Button>
            </GlassPanel>
          </LockedOverlay>
        </Section>

        <Section title="SplitPane (side by side ≥ 1024px, tabs below)">
          <div style={{ height: 260 }}>
            <SplitPane
              leftLabel="Left"
              rightLabel="Right"
              switcherLabel="Panes"
              left={<PaneDemo title="Left pane" lines={12} />}
              right={<PaneDemo title="Right pane" lines={12} />}
            />
          </div>
        </Section>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="Modal title"
        closeLabel="Close"
        footer={
          <>
            <Button onClick={() => setModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setModal(false)}>
              OK
            </Button>
          </>
        }
      >
        <p>Esc closes this dialog. Focus is trapped and the page behind keeps its state.</p>
      </Modal>
    </ScrollArea>
  );
}
