import PageLoader from '@/components/loading/PageLoader'

export default function Loading() {
  return (
    <PageLoader
      title="加载中"
      subtitle="正在读取页面..."
      mode="full"
    />
  )
}
