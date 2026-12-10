import { defineConfig } from 'vitepress'

const github = 'https://github.com/zhqi9277/marina-db'

const enGuide = [
  { text: 'Introduction', link: '/guide/' },
  { text: 'Getting started', link: '/guide/getting-started' },
  { text: 'CLI reference', link: '/guide/cli' },
  { text: 'Engines', link: '/guide/engines' },
  { text: 'Project config', link: '/guide/projects' },
  { text: 'Desktop app', link: '/guide/desktop' },
  { text: 'Mirrors', link: '/guide/mirrors' },
  { text: 'Troubleshooting', link: '/guide/troubleshooting' },
  { text: 'Contributing', link: '/guide/contributing' },
]

const zhGuide = [
  { text: '简介', link: '/zh/guide/' },
  { text: '快速开始', link: '/zh/guide/getting-started' },
  { text: '命令参考', link: '/zh/guide/cli' },
  { text: '数据库引擎', link: '/zh/guide/engines' },
  { text: '项目配置', link: '/zh/guide/projects' },
  { text: '桌面版', link: '/zh/guide/desktop' },
  { text: '镜像源', link: '/zh/guide/mirrors' },
  { text: '故障排查', link: '/zh/guide/troubleshooting' },
  { text: '参与贡献', link: '/zh/guide/contributing' },
]

export default defineConfig({
  title: 'Marina',
  description: 'Install, switch and run local databases from one CLI.',
  base: '/marina/',
  lastUpdated: true,
  cleanUrls: true,
  head: [['meta', { name: 'theme-color', content: '#e9a23b' }]],

  locales: {
    root: {
      label: 'English',
      lang: 'en',
      themeConfig: {
        nav: [
          { text: 'Guide', items: enGuide },
          { text: 'GitHub', link: github },
        ],
        sidebar: enGuide,
        editLink: {
          pattern: `${github}/edit/main/vitepress/:path`,
          text: 'Edit this page on GitHub',
        },
        search: { provider: 'local' },
        footer: { message: 'Released under the MIT License.', copyright: 'Copyright © Marina contributors' },
        outline: { label: 'On this page' },
        docFooter: { prev: 'Previous', next: 'Next' },
      },
    },
    zh: {
      label: '简体中文',
      lang: 'zh-CN',
      link: '/zh/',
      themeConfig: {
        nav: [
          { text: '指南', items: zhGuide },
          { text: 'GitHub', link: github },
        ],
        sidebar: zhGuide,
        editLink: {
          pattern: `${github}/edit/main/vitepress/:path`,
          text: '在 GitHub 上编辑此页',
        },
        search: { provider: 'local' },
        footer: { message: '基于 MIT 许可证发布。', copyright: '版权所有 © Marina 贡献者' },
        outline: { label: '本页内容' },
        docFooter: { prev: '上一页', next: '下一页' },
      },
    },
  },
})
