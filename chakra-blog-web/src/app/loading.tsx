import TacticalLoader from '@/components/loading/TacticalLoader'

export default function Loading() {
  return (
    <TacticalLoader
      title="加载中"
      subtitle="正在读取页面..."
      mode="full"
    />
  )
}
