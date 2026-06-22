<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import { useDark, useToggle } from '@vueuse/core'
import { SunIcon, MoonIcon } from '@heroicons/vue/24/outline'
import { useRouter } from 'vue-router'
import { ref } from 'vue'

const isDark = useDark()
const toggleDark = useToggle(isDark)
const router = useRouter()

const navItems = [
  { label: '首页', path: '/' },
  { label: 'AI 聊天', path: '/ai-chat' },
  { label: '智能客服', path: '/customer-service' },
  { label: 'ChatPDF', path: '/chat-pdf' }
]

// 添加全局状态来跟踪当前路由
const currentRoute = ref(router.currentRoute.value.path)

// 添加全局路由守卫
router.beforeEach((to, from, next) => {
  // 如果是从 ChatPDF 页面离开
  if (from.path === '/chat-pdf') {
    // 触发一个自定义事件，让 ChatPDF 组件知道要清理资源
    window.dispatchEvent(new CustomEvent('cleanupChatPDF'))
  }
  currentRoute.value = to.path
  next()
})
</script>

<template>
  <div class="app" :class="{ 'dark': isDark }">
    <nav class="navbar">
      <router-link to="/" class="logo">
        <span class="logo-mark">AI</span>
        <span>智伴空间</span>
      </router-link>

      <div class="nav-links">
        <router-link
          v-for="item in navItems"
          :key="item.path"
          :to="item.path"
          class="nav-link"
        >
          {{ item.label }}
        </router-link>
      </div>

      <button @click="toggleDark()" class="theme-toggle" :title="isDark ? '切换亮色模式' : '切换暗色模式'">
        <SunIcon v-if="isDark" class="icon" />
        <MoonIcon v-else class="icon" />
      </button>
    </nav>
    <router-view v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
  </div>
</template>

<style lang="scss">
:root {
  --navbar-height: 72px;
  --bg-color: #eef6ff;
  --text-color: #0f172a;
  --app-bg: radial-gradient(circle at 15% 10%, rgba(0, 223, 216, 0.24), transparent 30%),
    radial-gradient(circle at 85% 0%, rgba(139, 92, 246, 0.22), transparent 28%),
    linear-gradient(135deg, #f8fbff 0%, #edf7ff 45%, #f7f3ff 100%);
  --surface: rgba(255, 255, 255, 0.68);
  --surface-strong: rgba(255, 255, 255, 0.88);
  --border-color: rgba(15, 23, 42, 0.1);
  --primary: #007cf0;
  --primary-2: #00dfd8;
  --accent-purple: #8b5cf6;
  --accent-pink: #ff4d8d;
  --text-muted: #64748b;
  --shadow-soft: 0 24px 80px rgba(15, 23, 42, 0.12);
  --shadow-glow: 0 18px 60px rgba(0, 124, 240, 0.22);
  --radius-lg: 1.5rem;
}

.dark {
  --bg-color: #07111f;
  --text-color: #f8fafc;
  --app-bg: radial-gradient(circle at 18% 8%, rgba(0, 223, 216, 0.18), transparent 32%),
    radial-gradient(circle at 82% 5%, rgba(139, 92, 246, 0.22), transparent 30%),
    radial-gradient(circle at 50% 100%, rgba(0, 124, 240, 0.12), transparent 35%),
    linear-gradient(135deg, #020617 0%, #07111f 48%, #111827 100%);
  --surface: rgba(15, 23, 42, 0.62);
  --surface-strong: rgba(15, 23, 42, 0.82);
  --border-color: rgba(148, 163, 184, 0.16);
  --text-muted: #94a3b8;
  --shadow-soft: 0 24px 80px rgba(0, 0, 0, 0.35);
  --shadow-glow: 0 20px 70px rgba(0, 223, 216, 0.16);
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen,
    Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
  color: var(--text-color);
  background: var(--bg-color);
  min-height: 100vh;
}

button,
input,
select,
textarea {
  font: inherit;
}

.app {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  isolation: isolate;
  overflow-x: hidden;
  background: var(--app-bg);
  color: var(--text-color);

  &::before,
  &::after {
    content: '';
    position: fixed;
    width: 32rem;
    height: 32rem;
    border-radius: 999px;
    pointer-events: none;
    filter: blur(48px);
    opacity: 0.45;
    z-index: -1;
    animation: auroraFloat 16s ease-in-out infinite alternate;
  }

  &::before {
    left: -10rem;
    top: 7rem;
    background: radial-gradient(circle, rgba(0, 223, 216, 0.36), transparent 68%);
  }

  &::after {
    right: -8rem;
    bottom: 3rem;
    background: radial-gradient(circle, rgba(255, 77, 141, 0.24), transparent 68%);
    animation-delay: -5s;
  }
}

.navbar {
  position: sticky;
  top: 0;
  z-index: 100;
  min-height: var(--navbar-height);
  display: grid;
  grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr);
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 2rem;
  background: rgba(255, 255, 255, 0.48);
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  border-bottom: 1px solid var(--border-color);
  box-shadow: 0 12px 40px rgba(15, 23, 42, 0.08);

  .logo {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 0.75rem;
    font-size: 1.25rem;
    font-weight: 800;
    letter-spacing: -0.03em;
    text-decoration: none;
    color: inherit;
  }

  .logo-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.3rem;
    height: 2.3rem;
    border-radius: 0.85rem;
    color: white;
    font-size: 0.85rem;
    letter-spacing: 0.02em;
    background: linear-gradient(135deg, var(--primary), var(--primary-2));
    box-shadow: 0 10px 28px rgba(0, 124, 240, 0.28);
  }

  .logo span:last-child {
    background: linear-gradient(45deg, var(--primary), var(--primary-2), var(--accent-purple));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .nav-links {
    justify-self: center;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem;
    border: 1px solid var(--border-color);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.5);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
  }

  .nav-link {
    position: relative;
    padding: 0.55rem 0.9rem;
    border-radius: 999px;
    color: var(--text-muted);
    font-size: 0.92rem;
    font-weight: 650;
    text-decoration: none;
    white-space: nowrap;
    transition: color 0.25s ease, background 0.25s ease, transform 0.25s ease;

    &:hover {
      color: var(--text-color);
      background: rgba(255, 255, 255, 0.5);
      transform: translateY(-1px);
    }

    &.router-link-active {
      color: white;
      background: linear-gradient(135deg, rgba(0, 124, 240, 0.94), rgba(0, 223, 216, 0.9));
      box-shadow: 0 10px 24px rgba(0, 124, 240, 0.24);
    }
  }

  .theme-toggle {
    justify-self: end;
    width: 2.6rem;
    height: 2.6rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--border-color);
    cursor: pointer;
    border-radius: 999px;
    color: var(--text-color);
    background: var(--surface-strong);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.08);
    transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;

    &:hover {
      transform: translateY(-2px) rotate(8deg);
      border-color: rgba(0, 223, 216, 0.42);
      box-shadow: var(--shadow-glow);
    }

    .icon {
      width: 1.35rem;
      height: 1.35rem;
    }
  }

  .dark & {
    background: rgba(2, 6, 23, 0.58);
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.22);

    .nav-links {
      background: rgba(15, 23, 42, 0.62);
    }

    .nav-link:hover {
      background: rgba(148, 163, 184, 0.1);
    }
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.28s ease, transform 0.28s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@keyframes auroraFloat {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }

  to {
    transform: translate3d(2rem, -1.25rem, 0) scale(1.08);
  }
}

@media (max-width: 980px) {
  .navbar {
    grid-template-columns: 1fr auto;
    padding: 0.75rem 1rem;

    .nav-links {
      grid-column: 1 / -1;
      justify-self: stretch;
      overflow-x: auto;
      justify-content: flex-start;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }
    }
  }

  :root {
    --navbar-height: 122px;
  }
}

@media (max-width: 640px) {
  .navbar {
    .logo {
      font-size: 1.05rem;
    }

    .nav-link {
      padding: 0.5rem 0.75rem;
      font-size: 0.86rem;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
