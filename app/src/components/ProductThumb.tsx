import { usePhotoUrl } from '../lib/photos'
import { productIcon } from '../lib/products'
import type { Product } from '../lib/types'
import { IconTile } from './Icon'

/** A product's photo, or its icon on its tint when it has none. */
export function ProductThumb({ product, size = 48 }: { product: Pick<Product, 'photo_path' | 'icon' | 'category' | 'tone' | 'name'>; size?: number }) {
  const url = usePhotoUrl(product.photo_path)
  if (product.photo_path)
    return (
      <span className="thumb" style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }}>
        {url && <img src={url} alt="" loading="lazy" draggable={false} />}
      </span>
    )
  return <IconTile name={productIcon(product)} tone={product.tone} size={size} />
}
