export type Badge = 'Live' | 'Flagship' | 'New';

export interface Project {
  id: string;
  name: string;
  nameZh?: string;
  description: string;
  longDesc: string;
  tags: string[];
  lang: string;
  langColor: string;
  stars: number;
  githubUrl: string;
  liveUrl?: string;
  featured?: boolean;
  badges?: Badge[];
}

export const projects: Project[] = [
  {
    id: 'pindou-studio',
    name: 'Pindou Studio',
    nameZh: '拼豆 Studio',
    description: '在线拼豆图纸设计工具，手机电脑打开即用',
    longDesc: '从网格手绘到图片一键转图纸的完整工具链：K-means++ 取色 + CIEDE2000 色彩匹配，Perler、Hama、Artkal 三大品牌共 236 个色号。图纸导出 PNG/SVG 附色号清单与用量统计，3 倍超采样打印放大不糊。内置 18 篇拼豆教程，移动端支持双指缩放绘制，中英日韩四语言。',
    tags: ['React 18', 'Vite', 'Tailwind v4', 'Web Worker'],
    lang: 'JavaScript',
    langColor: '#F7DF1E',
    stars: 3,
    githubUrl: 'https://github.com/Aswellle/Pindou-Studio',
    liveUrl: 'https://tangnotes.site',
    featured: true,
    badges: ['Live', 'Flagship'],
  },
  {
    id: '2image',
    name: '2image',
    nameZh: '兔图',
    description: 'Windows 桌面 AI 绘图工具，内置 22 个生图服务',
    longDesc: '不注册任何账号也能直接出图（Pollinations 开箱即用），覆盖 FLUX、Gemini、通义万相、GPT-Image、硅基流动等 22 个免费与付费服务。智能路由按场景自动排序接口，支持图生图、一次 6 张批量变体、顺序队列挂机生成，中文描述自动翻译成提示词，所有数据只存本地。',
    tags: ['Python', 'Tkinter', 'AI', 'PyInstaller'],
    lang: 'Python',
    langColor: '#3572A5',
    stars: 2,
    githubUrl: 'https://github.com/Aswellle/2image',
  },
  {
    id: 'quick-translate',
    name: 'quick-translate',
    description: 'Windows 复制即翻译悬浮窗，任意应用可用',
    longDesc: '在任意应用里复制一段文本，翻译浮窗立刻出现在光标旁——读文档、看论文、回外文邮件全程不用切窗口。DeepL、腾讯、百度、有道、Google 五路自动降级，翻译历史可搜索收藏，密钥 AES-256-GCM 加密存储，支持后台静默自动更新，安装包仅 5MB、空闲内存 ≤50MB。',
    tags: ['Tauri 2', 'Rust', 'React 19', 'SQLite'],
    lang: 'Rust',
    langColor: '#CE422B',
    stars: 0,
    githubUrl: 'https://github.com/Aswellle/quick-translate',
  },
  {
    id: 'lightalbum',
    name: 'LightAlbum',
    description: '本地优先桌面照片管理器，支持 RAW 与 HEIC',
    longDesc: 'Apple Photos 风格的桌面应用，完全离线。支持 10 万张以上照片虚拟化渲染、16 种 RAW 格式（含 HEIC/AVIF），密码保护私人相册，实时文件夹监听自动同步，深色 / 浅色 / 系统主题。',
    tags: ['Tauri 2', 'Rust', 'React 19', 'Tailwind'],
    lang: 'Rust',
    langColor: '#CE422B',
    stars: 0,
    githubUrl: 'https://github.com/Aswellle/LightAlbum',
    badges: ['New'],
  },
  {
    id: 'instadownloader',
    name: 'InstaDownloader',
    description: 'Instagram 媒体存档器——帖子、轮播图、Reels 与主页全部归档到本地硬盘',
    longDesc: '粘贴链接 → 预览多图 → 批量下载 → 永久归档，全程本地完成，无需登录，匿名优先：公开内容绝不携带账号 Cookie。Electron 44 + React 19 桌面应用配零依赖 Python Worker，公开 embed 多层回退解析；下载引擎支持 1–6 并发、断点续传与失败退避重试，文件按 用户名/日期/类型 自动归档；全屏媒体库可缩略图检索与批量下载，图片本地缓存让 CDN 链接过期后依然可见。Windows / macOS / Linux，内置 Python 运行时，安装包开箱即用。',
    tags: ['Electron 44', 'React 19', 'Zustand', 'Tailwind v4', 'Python'],
    lang: 'TypeScript',
    langColor: '#3178C6',
    stars: 2,
    githubUrl: 'https://github.com/Aswellle/InstaDownloader',
    liveUrl: 'https://github.com/Aswellle/InstaDownloader/releases/latest',
  },
  {
    id: 'wemedia-crawler',
    name: 'WeMediaCrawler',
    nameZh: '自媒体爬虫',
    description: '多平台自媒体数据采集工具，支持小红书、抖音、快手、B站、微博、贴吧、知乎',
    longDesc: '基于 Playwright 浏览器自动化框架，通过 CDP 模式复用本地 Chrome 登录态，无需 JS 逆向即可绕过平台签名机制。支持关键词搜索、指定帖子爬取、二级评论、创作者主页、IP 代理池与评论词云生成。本分支对 WebUI 进行全面重新设计，提供可视化配置、实时日志监控与数据预览导出，降低多平台数据采集的使用门槛。',
    tags: ['Playwright', 'FastAPI', 'Python', 'WebUI'],
    lang: 'Python',
    langColor: '#3572A5',
    stars: 4,
    githubUrl: 'https://github.com/Aswellle/WeMediaCrawler',
    badges: ['New'],
  },
];
