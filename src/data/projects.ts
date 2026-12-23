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
    description: '把灵感，一颗一颗烫进珠子里。',
    longDesc: '免费在线拼豆图纸生成与像素画创作工具：照片一键转换为专业级拼豆图纸，网格画布自由创作，支持 Perler、Hama、Artkal、COCO、MARD 等品牌色卡匹配，导出 PNG/SVG 高清图纸。Perler/Hama/fuse bead pattern generator, image to pixel art, brand color matching, dithering, PNG/SVG export.',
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
    description: '桌面 AI 图片生成器 · 内置 23 个免费、付费及商用生图服务',
    longDesc: '本地 AI 图片创作工作台：统一接入多种免费、付费与商用 AI 生图服务，支持文生图、图生图、智能路由、Prompt 优化、批量变体与任务队列，让不同 AI 图像模型在一个桌面工具里协同创作。',
    tags: ['Python', 'Tkinter', 'AI', 'PyInstaller'],
    lang: 'Python',
    langColor: '#3572A5',
    stars: 2,
    githubUrl: 'https://github.com/Aswellle/2image',
  },
  {
    id: 'quick-translate',
    name: 'quick-translate',
    description: '复制，就是翻译。任何应用，任何语言。',
    longDesc: '复制即翻译 · 剪贴板翻译工具。复制任意文本，译文浮窗立刻出现在光标旁边，无需切换应用、无需打开网页、无需粘贴框。支持 DeepL / 腾讯 / 百度 / 有道 / Google 五翻译源自动 Fallback。基于 Tauri + Rust 开发，安装包仅 5MB。',
    tags: ['Tauri 2', 'Rust', 'React 19', 'SQLite'],
    lang: 'Rust',
    langColor: '#CE422B',
    stars: 0,
    githubUrl: 'https://github.com/Aswellle/quick-translate',
  },
  {
    id: 'lightalbum',
    name: 'LightAlbum',
    description: '让本地文件夹，成为真正的私人照片库。',
    longDesc: '面向大型图库的本地优先、跨平台桌面照片管理器：通过虚拟化网格与瀑布流浏览海量照片，提供全屏预览、缩放、EXIF 信息、搜索、相册、标签、收藏和私密相册。支持 JPEG、PNG、WebP、AVIF、TIFF、BMP、HEIC/HEIF 等常见图像格式，并支持提取 CR2、CR3、NEF、ARW、DNG、ORF、RW2、RAF 等相机 RAW 文件的内嵌预览。原图始终留在原位置。',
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
    description: '把 Instagram 媒体完整地归档在你自己的硬盘上。',
    longDesc: 'Instagram媒体存档器— 下载帖子、轮播图、Reels 及个人资料至您自己的硬盘。无需登录，应用内浏览，批量下载。设计上以匿名优先。Instagram media archiver — download posts, carousels, Reels & profiles to your own disk. No login required, in-app browsing, batch downloads. Anonymous-first by design.',
    tags: ['Electron 44', 'React 19', 'Zustand', 'Tailwind v4', 'Python'],
    lang: 'TypeScript',
    langColor: '#3178C6',
    stars: 2,
    githubUrl: 'https://github.com/Aswellle/InstaDownloader',
  },
  {
    id: 'wemedia-crawler',
    name: 'WeMediaCrawler',
    nameZh: '自媒体爬虫',
    description: '多平台自媒体平台爬虫',
    longDesc: '🎯多平台自媒体数据爬虫—支持小红书、抖音、快手、B站、微博、贴吧、知乎媒体/评论，提供现代化WebUI可视化操作界面|Playwright+FastAPI',
    tags: ['Playwright', 'FastAPI', 'Python', 'WebUI'],
    lang: 'Python',
    langColor: '#3572A5',
    stars: 4,
    githubUrl: 'https://github.com/Aswellle/WeMediaCrawler',
    badges: ['New'],
  },
];
