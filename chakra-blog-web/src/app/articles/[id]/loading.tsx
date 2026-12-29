import TacticalLoader from '@/components/loading/TacticalLoader'

export default function ArticleDetailLoading() {
  return (
    <TacticalLoader
      title="加载中"
      subtitle="正在读取文章内容..."
      mode="full"
    />
  )
}
