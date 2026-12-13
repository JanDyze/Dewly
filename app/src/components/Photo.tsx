import type { CSSProperties } from 'react'
import { usePhotoUrl } from '../lib/photos'
import { Icon } from './Icon'

/** A stored skin photo (or a placeholder while its link loads). */
export function PhotoView({ path, tag, alt = '', style, className = '' }: { path: string | null | undefined; tag?: string; alt?: string; style?: CSSProperties; className?: string }) {
  const url = usePhotoUrl(path)
  return (
    <div className={`ph ${className}`} style={style}>
      {url ? <img src={url} alt={alt} loading="lazy" draggable={false} /> : path ? null : (
        <div className="ph-empty" style={{ height: '100%' }}>
          <Icon name="camera" size={22} />
        </div>
      )}
      {tag && <span className="ph-tag">{tag}</span>}
    </div>
  )
}
