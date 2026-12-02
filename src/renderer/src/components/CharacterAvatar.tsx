import { useEffect, useRef } from 'react'

interface CharacterAvatarProps {
  src: string
  /** 일시정지 상태 */
  paused: boolean
  /** 일시정지 때 바꿔 보여줄 "쉬는 중" 이미지. 없으면 그 순간 장면에서 멈추고 흐려진다 */
  restSrc?: string | null
  className?: string
}

/**
 * 움직이는 캐릭터(GIF·WebP) 원형 아바타.
 * 일시정지하면
 *  - 쉬는 중 이미지가 있으면 그 이미지로 부드럽게 바뀌고
 *  - 없으면 그 순간의 장면을 canvas 에 옮겨 그려 애니메이션을 멈춘다
 *    (움직이는 이미지는 브라우저에서 직접 멈출 수 없어서 canvas 로 대신 보여줌)
 */
function CharacterAvatar({
  src,
  paused,
  restSrc = null,
  className = ''
}: CharacterAvatarProps): React.JSX.Element {
  const freeze = paused && !restSrc
  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!freeze) return
    const img = imgRef.current
    const canvas = canvasRef.current
    if (!img || !canvas || !img.complete || img.naturalWidth === 0) return

    const size = Math.round(canvas.clientWidth * window.devicePixelRatio)
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    // object-cover 와 같이 가운데 정사각형만
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size
    )
  }, [freeze, src])

  return (
    <div className={`relative overflow-hidden rounded-full ${className}`}>
      <img
        ref={imgRef}
        src={src}
        alt="character"
        draggable={false}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          freeze ? 'invisible' : paused ? 'opacity-0' : 'opacity-100'
        }`}
      />
      {restSrc && (
        // 미리 불러 두고 투명하게 숨겨 두었다가 일시정지 때 나타남
        <img
          src={restSrc}
          alt=""
          aria-hidden
          draggable={false}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            paused ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
      {freeze && (
        <canvas
          ref={canvasRef}
          aria-hidden
          className="absolute inset-0 h-full w-full opacity-75 grayscale-[55%] transition"
        />
      )}
    </div>
  )
}

export default CharacterAvatar
