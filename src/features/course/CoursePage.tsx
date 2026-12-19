import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AsyncView } from '../../data/AsyncView';
import { loadCourse } from '../../data/loader';
import type { Course } from '../../data/types';
import { useAsync } from '../../data/useAsync';
import { Badge } from '../../design/Badge';
import { Button } from '../../design/Button';
import { GlassPanel } from '../../design/GlassPanel';
import { BookIcon, CheckIcon, LockIcon, ShuffleIcon, VolumeIcon } from '../../design/icons';
import { ProgressBar } from '../../design/ProgressBar';
import { ScrollArea } from '../../design/ScrollArea';
import { Spinner } from '../../design/Spinner';
import { Tooltip } from '../../design/Tooltip';
import { useToast } from '../../design/Toast';
import { cx } from '../../design/cx';
import { describeSession, enroll, openReview } from '../../engine/progression';
import { useT } from '../../i18n/context';
import { useMascot, useTutorial } from '../../mascot/context';
import { exportBackup } from '../../storage/backup';
import { enrollmentRepo } from '../../storage/enrollmentRepo';
import { resetCourse } from '../../storage/reset';
import { sessionRecordRepo } from '../../storage/sessionRecordRepo';
import { tutorialRepo } from '../../storage/tutorialRepo';
import type { Enrollment, SessionStatus } from '../../storage/types';
import { ConfirmDangerDialog } from '../settings/ConfirmDangerDialog';
import { ImportDialog } from '../settings/ImportDialog';
import s from './course.module.css';
import { buildChips, buildMatrix, unitLabel, type Chip, type ChipState } from './progressMap';

interface CourseData {
  course: Course;
  enrollment: Enrollment | undefined;
  statuses: Map<number, SessionStatus>;
}

async function loadCourseData(courseId: string): Promise<CourseData> {
  const course = await loadCourse(courseId);
  const enrollment = await enrollmentRepo.get(courseId);
  const statuses = new Map<number, SessionStatus>();
  if (enrollment) {
    for (const r of await sessionRecordRepo.listByCourse(courseId)) statuses.set(r.sessionIndex, r.status);
  }
  return { course, enrollment, statuses };
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export function CoursePage() {
  const { courseId = '' } = useParams();
  const state = useAsync(() => loadCourseData(courseId), [courseId]);
  return (
    <AsyncView state={state}>
      {d =>
        d.enrollment ? (
          <EnrolledView courseId={courseId} data={{ ...d, enrollment: d.enrollment }} reload={state.reload} />
        ) : (
          <IntroView courseId={courseId} course={d.course} />
        )
      }
    </AsyncView>
  );
}

/* ------------------------------ not enrolled ------------------------------ */

function IntroView({ courseId, course }: { courseId: string; course: Course }) {
  const t = useT();
  const navigate = useNavigate();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = course.units.length * 4;

  const start = async () => {
    setWorking(true);
    setError(null);
    try {
      await enroll(courseId);
      navigate(`/course/${courseId}/learn`);
    } catch (e) {
      setError(`${t('course.enrollFailed')} (${errorText(e)})`);
      setWorking(false);
    }
  };

  return (
    <div className={s.page}>
      <CourseHead course={course} />
      <ScrollArea className={s.pageScroll}>
        <GlassPanel className={s.info} padding="none">
          <p className={s.description}>{course.description}</p>
          <div className={s.facts}>
            <span>
              {course.level.from} → {course.level.to}
            </span>
            <span>{t('course.structure', { units: course.units.length, total })}</span>
            {course.estimatedMinutesPerSession != null && (
              <span>{t('course.sessionLength', { minutes: course.estimatedMinutesPerSession })}</span>
            )}
            <span>
              {t('course.authors')}: {course.authors.map(a => a.name).join(', ')}
            </span>
            <span>
              {t('course.license')}: {course.license}
            </span>
          </div>
          <h2 className={s.sectionTitle}>{t('course.unitList')}</h2>
          <ul className={s.unitList}>
            {course.units.map(u => (
              <li key={u.id} className={s.unitItem}>
                <span className={s.unitName}>
                  {unitLabel(u.number)} · {u.title}
                </span>
                <Badge tone={u.status === 'ready' ? 'success' : 'neutral'}>{t(`course.unitStatus.${u.status}`)}</Badge>
              </li>
            ))}
          </ul>
          <div className={s.cta}>
            {working ? (
              <div className={s.working} role="status">
                <Spinner size={24} label={t('course.generatingOrder')} />
                <span>{t('course.generatingOrder')}</span>
              </div>
            ) : (
              <Button variant="primary" className={s.bigButton} onClick={() => void start()} data-tour="course-start">
                {t('course.start')}
              </Button>
            )}
          </div>
          {error && (
            <div role="alert" className={s.error}>
              {error}
            </div>
          )}
        </GlassPanel>
      </ScrollArea>
    </div>
  );
}

function CourseHead({ course, actions }: { course: Course; actions?: ReactNode }) {
  return (
    <GlassPanel className={s.head} padding="none">
      <div className={s.headText}>
        <h1 className={s.title}>{course.title}</h1>
        {course.subtitle && <p className={s.subtitle}>{course.subtitle}</p>}
      </div>
      {actions && <div className={s.headActions}>{actions}</div>}
    </GlassPanel>
  );
}

/* -------------------------------- enrolled -------------------------------- */

const LESSON_ICONS = [BookIcon, ShuffleIcon, VolumeIcon, PencilGlyph] as const;

function PencilGlyph({ size = 16 }: { size?: number }) {
  return (
    <span aria-hidden="true" style={{ fontSize: size }}>
      ✎
    </span>
  );
}

function EnrolledView({ courseId, data, reload }: { courseId: string; data: CourseData & { enrollment: Enrollment }; reload: () => void }) {
  const { course, enrollment, statuses } = data;
  const t = useT();
  const navigate = useNavigate();
  const toast = useToast();
  const { say, startTutorial } = useMascot();
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const completed = enrollment.status === 'completed';
  const total = enrollment.sessionOrder.length;
  const chips = useMemo(
    () => buildChips(enrollment.sessionOrder, enrollment.currentIndex, completed, statuses),
    [enrollment, completed, statuses],
  );
  const matrix = useMemo(() => buildMatrix(chips, course.units.length), [chips, course.units.length]);
  const current = completed ? null : describeSession(course, enrollment, enrollment.currentIndex);

  // First visit of an active course: the guided tour. Completed courses get the celebration + review tutorial instead.
  useTutorial('course', !completed);

  const celebrated = useRef(false);
  useEffect(() => {
    if (!completed || celebrated.current) return;
    celebrated.current = true;
    const marker = `course-completed:${courseId}`;
    void (async () => {
      try {
        if (await tutorialRepo.get(marker)) return;
        await tutorialRepo.mark(marker, 'completed');
        await say('course.completed', { courseTitle: course.title });
        await startTutorial('reviewMode');
      } catch {
        /* the reaction is a nicety; the page works without it */
      }
    })();
  }, [completed, courseId, course.title, say, startTutorial]);

  // Keep the current chip in view inside the horizontal scroller (never scroll the page).
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = scroller.current;
    const chip = box?.querySelector<HTMLElement>('[data-state="current"]');
    if (box && chip) box.scrollLeft = Math.max(0, chip.offsetLeft - box.clientWidth / 2 + chip.offsetWidth / 2);
  }, [enrollment.currentIndex]);

  const openReviewAt = async (index: number | 'random') => {
    setError(null);
    try {
      const ctx = await openReview(courseId, index);
      navigate(`/course/${courseId}/review/${ctx.sessionIndex}`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const menu = (
    <div className={s.menuWrap} data-tour="course-menu">
      <Button variant="secondary" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>
        {t('course.menu')}
      </Button>
      {menuOpen && (
        <GlassPanel
          className={s.menu}
          padding="none"
          role="menu"
          onKeyDown={e => {
            if (e.key === 'Escape') setMenuOpen(false);
          }}
          onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMenuOpen(false);
          }}
        >
          <button
            role="menuitem"
            className={s.menuItem}
            onClick={() => {
              setMenuOpen(false);
              exportBackup().then(
                () => toast.show(t('settings.exportDone'), 'success'),
                () => toast.show(t('settings.opFailed'), 'error'),
              );
            }}
          >
            {t('settings.export')}
          </button>
          <button
            role="menuitem"
            className={s.menuItem}
            onClick={() => {
              setMenuOpen(false);
              setImportOpen(true);
            }}
          >
            {t('settings.import')}
          </button>
          <button
            role="menuitem"
            className={cx(s.menuItem, s.menuDanger)}
            onClick={() => {
              setMenuOpen(false);
              setResetOpen(true);
            }}
          >
            {t('settings.resetCourse')}
          </button>
        </GlassPanel>
      )}
    </div>
  );

  const progressLabel = t('course.sessions', { done: enrollment.currentIndex, total });

  return (
    <div className={s.page}>
      <CourseHead course={course} actions={menu} />
      <ScrollArea className={s.pageScroll}>
        <GlassPanel className={s.mapPanel} padding="none" data-tour="course-progress-map">
          <h2 className={s.sectionTitle}>{t('course.progressMap')}</h2>
          <ProgressBar value={enrollment.currentIndex} max={total} label={progressLabel} />
          <div ref={scroller} className={cx(s.mapScroll, 'scroll')}>
            <div className={s.chips}>
              {chips.map(chip => (
                <ChipButton key={chip.index} chip={chip} completed={completed} onOpen={() => void openReviewAt(chip.index)} />
              ))}
            </div>
          </div>
          <Legend />
        </GlassPanel>

        <GlassPanel className={s.mapPanel} padding="none">
          <h2 className={s.sectionTitle}>{t('course.matrix')}</h2>
          <div className={s.matrixWrap}>
            <div className={s.matrix} style={{ gridTemplateColumns: `auto repeat(${course.units.length}, 18px)` }}>
              {matrix.map((row, li) => (
                <MatrixRow key={li} label={t(`lesson.${li + 1}`)} states={row} />
              ))}
            </div>
          </div>
        </GlassPanel>

        <GlassPanel className={s.info} padding="none">
          {completed ? (
            <>
              <span className={s.ctaText}>{t('course.completedBanner')}</span>
              <div className={s.cta}>
                <Button
                  variant="primary"
                  className={s.bigButton}
                  icon={<ShuffleIcon size={18} />}
                  data-tour="course-random-review"
                  onClick={() => void openReviewAt('random')}
                >
                  {t('course.randomReview')}
                </Button>
              </div>
            </>
          ) : (
            current && (
              <div className={s.cta}>
                <Button
                  variant="primary"
                  className={s.bigButton}
                  data-tour="course-current-cta"
                  onClick={() => navigate(`/course/${courseId}/learn`)}
                >
                  {t('course.resume')}
                </Button>
                <span className={s.ctaText}>
                  {t('course.currentLabel', {
                    n: current.index + 1,
                    total,
                    lesson: t(`lesson.${current.lesson}`),
                    unit: String(current.unitNumber).padStart(2, '0'),
                  })}
                </span>
              </div>
            )
          )}
          {error && (
            <div role="alert" className={s.error}>
              {error}
            </div>
          )}
        </GlassPanel>
      </ScrollArea>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
      <ConfirmDangerDialog
        open={resetOpen}
        title={t('course.resetTitle')}
        message={t('course.resetConfirm')}
        confirmLabel={t('settings.resetCourse')}
        onClose={() => setResetOpen(false)}
        onConfirm={async () => {
          await resetCourse(courseId);
          setResetOpen(false);
          toast.show(t('course.resetDone'), 'success');
          reload();
        }}
      />
    </div>
  );
}

function ChipButton({ chip, completed, onOpen }: { chip: Chip; completed: boolean; onOpen: () => void }) {
  const t = useT();
  const Icon = LESSON_ICONS[chip.lesson - 1] ?? BookIcon;
  const clickable = completed;
  const tip = clickable
    ? t('course.openReview', { n: chip.index + 1 })
    : chip.state === 'done'
      ? t('course.done')
      : chip.state === 'current'
        ? t('course.currentSession')
        : chip.state === 'skipped'
          ? t('course.skipped')
          : t('course.locked');
  const label = `${t(`lesson.${chip.lesson}`)} · ${unitLabel(chip.unit)} — ${tip}`;

  return (
    <Tooltip text={tip}>
      <button
        type="button"
        className={cx(s.chip, s[chip.state], clickable && s.clickable)}
        data-state={chip.state}
        data-tour={chip.state === 'current' ? 'course-current-session' : undefined}
        aria-label={label}
        aria-current={chip.state === 'current' ? 'step' : undefined}
        aria-disabled={!clickable}
        onClick={clickable ? onOpen : undefined}
      >
        <span className={s.chipIcon}>
          {chip.state === 'done' ? <CheckIcon size={16} /> : chip.state === 'locked' ? <LockIcon size={14} /> : <Icon size={16} />}
        </span>
        <span>{unitLabel(chip.unit)}</span>
        <span className={s.chipNo}>L{chip.lesson}</span>
      </button>
    </Tooltip>
  );
}

function Legend() {
  const t = useT();
  const items: Array<[ChipState, string]> = [
    ['done', t('course.done')],
    ['current', t('course.currentSession')],
    ['locked', t('course.locked')],
    ['skipped', t('course.skipped')],
  ];
  return (
    <div className={s.legend} aria-label={t('course.legend')}>
      {items.map(([state, label]) => (
        <span key={state} className={s.legendItem}>
          <span className={cx(s.swatch, s[state])} aria-hidden="true" />
          {label}
        </span>
      ))}
    </div>
  );
}

const CELL_CLASS: Record<ChipState, string> = {
  done: s.cellDone ?? '',
  current: s.cellCurrent ?? '',
  locked: s.cellLocked ?? '',
  skipped: s.cellSkipped ?? '',
};

function MatrixRow({ label, states }: { label: string; states: ChipState[] }) {
  return (
    <>
      <span className={s.matrixLabel}>{label}</span>
      {states.map((state, i) => (
        <span key={i} className={cx(s.cell, CELL_CLASS[state])} data-state={state} />
      ))}
    </>
  );
}
