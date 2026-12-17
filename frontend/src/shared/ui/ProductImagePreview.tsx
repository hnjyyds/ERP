import { Image } from 'antd'
import { X } from 'lucide-react'
import { cloneElement, type ReactElement, type ReactNode } from 'react'

import { t } from '@/app/appI18n'

type Props = {
  name: string
  imageNames?: (string | null)[]
  children: ReactNode
}

export function ProductImagePreview({ name, imageNames, children }: Props) {
  return (
    <Image.PreviewGroup
      classNames={{ popup: { root: 'product-image-preview' } }}
      preview={{
        closeIcon: (
          <span role="img" aria-label={t('masterdata.product.preview.close')}>
            <X size={20} aria-hidden />
          </span>
        ),
        actionsRender: (originalNode, { icons }) => cloneElement(originalNode, {},
          (['prev', 'flipY', 'flipX', 'rotateLeft', 'rotateRight', 'zoomOut', 'zoomIn', 'next'] as const).map((action) => {
            const icon = icons[`${action}Icon`]
            return icon ? cloneElement(icon as ReactElement<{ 'aria-label': string }>, {
              key: action,
              'aria-label': t(`masterdata.product.preview.${action}`),
            }) : null
          }),
        ),
        // 大图预览同样保留文件名与可访问名称，避免多图时只能看到图片本身。
        imageRender: (originalNode, { current }) => {
          const fileName =
            imageNames?.[current] ||
            t('masterdata.product.imageFallbackName', { index: current + 1 })
          const alt = t('masterdata.product.imageAccessibleName', {
            name,
            index: current + 1,
            fileName,
          })
          return (
            <figure className="product-preview-figure">
              {cloneElement(originalNode as ReactElement<{ alt?: string }>, { alt })}
              <figcaption className="product-preview-name">{fileName}</figcaption>
            </figure>
          )
        },
      }}
    >
      {children}
    </Image.PreviewGroup>
  )
}
