import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../design/Badge';
import { GlassPanel } from '../../design/GlassPanel';
import { ProgressBar } from '../../design/ProgressBar';
import type { CatalogEntry } from '../../data/types';
import { useT } from '../../i18n/context';
import type { Enrollment } from '../../storage/types';
import s from './home.module.css';

export interface CourseCardProps {
  course: CatalogEntry;
  enrollment?: Enrollment;
  /** Marks the card as the target of the home tutorial. */
  tourTarget?: boolean;
}

export function CourseCard({ course, enrollment, tourTarget }: CourseCardProps) {
  const t = useT();
  const [coverFailed, setCoverFailed] = useState(false);
  const langs = `${course.targetLanguage.code.toUpperCase()} → ${course.learnerLanguage.code.toUpperCase()}`;
  const completed = enrollment?.status === 'completed';
  const inProgress = enrollment?.status === 'active';
  const total = enrollment?.sessionOrder.length ?? 0;

  return (
    <Link to={`/course/${course.id}`} className={s.cardLink} data-tour={tourTarget ? 'home-course-card' : undefined} data-course={course.id}>
      <GlassPanel padding="none" className={s.card}>
        <div className={s.cover}>
          {course.coverImage && !coverFailed ? (
            <img
              className={s.coverImg}
              src={`${import.meta.env.BASE_URL}data/${course.coverImage}`}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setCoverFailed(true)}
            />
          ) : (
            <span className={s.coverLang} aria-hidden="true">
              {langs}
            </span>
          )}
          <div className={s.badges}>
            {course.status === 'preview' && <Badge tone="gold">{t('home.badge.preview')}</Badge>}
            {inProgress && <Badge tone="aqua">{t('home.badge.inProgress')}</Badge>}
            {completed && <Badge tone="success">{t('home.badge.completed')}</Badge>}
          </div>
        </div>
        <div className={s.body}>
          <h2 className={s.title}>{course.title}</h2>
          {course.subtitle && <p className={s.subtitle}>{course.subtitle}</p>}
          <div className={s.meta}>
            <Badge tone="aqua">
              {course.level.from} → {course.level.to}
            </Badge>
            <span>{t('course.units', { count: course.unitCount })}</span>
            <span aria-hidden="true">·</span>
            <span>{langs}</span>
          </div>
          {enrollment && inProgress && total > 0 && (
            <ProgressBar value={enrollment.currentIndex} max={total} label={`${t('home.badge.inProgress')}: ${enrollment.currentIndex}/${total}`} />
          )}
          {course.tags.length > 0 && (
            <div className={s.tags}>
              {course.tags.map(tag => (
                <span key={tag} className={s.tag}>
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </GlassPanel>
    </Link>
  );
}
