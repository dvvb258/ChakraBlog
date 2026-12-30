import PageLoader from '@/components/loading/PageLoader'

export default function ArticleDetailLoading() {
  return (
    <PageLoader
      title="加载中"
      subtitle="正在读取文章内容..."
      mode="full"
    />
  )
}
