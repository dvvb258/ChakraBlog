import PageLoader from '@/components/loading/PageLoader'

export default function SeriesDetailLoading() {
  return (
    <PageLoader
      title="加载中"
      subtitle="正在读取专栏内容..."
      mode="full"
    />
  )
}
