import { defineConfig } from 'vite'
export default defineConfig(({ mode }) => ({
  define: { __MINI__: mode === 'mini' },
  plugins: [
    {
      name: 'entry',
      transformIndexHtml(html) {
        return html.replace(
          '<!--platform-->',
          mode === 'mini'
            ? '<script src="https://telegram.org/js/telegram-web-app.js"></script>'
            : '<script defer src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"></script>',
        )
      },
    },
  ],
}))
