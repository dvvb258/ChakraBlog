import TacticalLoader from '@/components/loading/TacticalLoader'

export default function SeriesDetailLoading() {
  return (
    <TacticalLoader
      title="加载中"
      subtitle="正在读取专栏内容..."
      mode="full"
    />
  )
}
