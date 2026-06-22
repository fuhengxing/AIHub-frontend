<template>
  <div class="home" :class="{ 'dark': isDark }">
    <div class="container">
      <section class="hero-section">
        <div class="hero-badge">
          <span class="badge-dot"></span>
          AI Productivity Hub
        </div>
        <h1 class="title">智伴空间 AI 应用中心</h1>
        <p class="subtitle">
          集合智能对话、知识库问答与课程客服，把你的 AI 能力聚合成一个高效工作台。
        </p>
        <div class="hero-actions">
          <router-link to="/ai-chat" class="primary-cta">立即体验 AI 聊天</router-link>
          <router-link to="/chat-pdf" class="secondary-cta">上传 PDF 开始问答</router-link>
        </div>
      </section>

      <section class="apps-section">
        <div class="section-heading">
          <span>Applications</span>
          <h2>选择你的 AI 助手</h2>
        </div>
        <div class="cards-grid">
          <router-link
            v-for="app in aiApps"
            :key="app.id"
            :to="app.route"
            class="card"
          >
            <div class="card-glow"></div>
            <div class="card-content">
              <div class="icon-box">
                <component :is="app.icon" class="icon" :class="app.iconClass" />
              </div>
              <h3>{{ app.title }}</h3>
              <p>{{ app.description }}</p>
              <div class="card-footer">
                <span>{{ app.badge }}</span>
                <strong>进入应用 →</strong>
              </div>
            </div>
          </router-link>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useDark } from '@vueuse/core'
import {
  ChatBubbleLeftRightIcon,
  UserGroupIcon,
  DocumentTextIcon
} from '@heroicons/vue/24/outline'

const isDark = useDark()

const aiApps = ref([
  {
    id: 1,
    title: 'AI 聊天',
    description: '多模态对话机器人，支持图片、音频等',
    route: '/ai-chat',
    icon: ChatBubbleLeftRightIcon,
    badge: 'Multimodal'
  },
  {
    id: 3,
    title: '智伴空间智能客服',
    description: '24小时在线的智能课程咨询师',
    route: '/customer-service',
    icon: UserGroupIcon,
    badge: 'Service AI'
  },
  {
    id: 4,
    title: 'ChatPDF',
    description: '打造你的个人知识库，与知识库自由对话',
    route: '/chat-pdf',
    icon: DocumentTextIcon,
    badge: 'Knowledge'
  }
])
</script>

<style scoped lang="scss">
.home {
  min-height: calc(100vh - var(--navbar-height));
  padding: 4rem 2rem 5rem;
  background: transparent;
  transition: color 0.3s;

  .container {
    max-width: 1480px;
    margin: 0 auto;
    padding: 0 2rem;
  }

  .hero-section {
    position: relative;
    max-width: 960px;
    margin: 0 auto 4rem;
    text-align: center;
    animation: fadeIn 0.8s ease-out;

    &::before {
      content: '';
      position: absolute;
      left: 50%;
      top: 54%;
      width: min(760px, 90vw);
      height: 260px;
      transform: translate(-50%, -50%);
      background: radial-gradient(circle, rgba(0, 223, 216, 0.18), transparent 68%);
      filter: blur(20px);
      z-index: -1;
    }
  }

  .hero-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1.25rem;
    padding: 0.55rem 0.9rem;
    border: 1px solid rgba(0, 223, 216, 0.24);
    border-radius: 999px;
    color: var(--primary);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    background: rgba(255, 255, 255, 0.48);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5), 0 12px 40px rgba(0, 124, 240, 0.1);
    backdrop-filter: blur(14px);
  }

  .badge-dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 999px;
    background: var(--primary-2);
    box-shadow: 0 0 18px var(--primary-2);
  }

  .title {
    font-size: clamp(2.8rem, 7vw, 5.8rem);
    line-height: 1.02;
    margin-bottom: 1.25rem;
    letter-spacing: -0.08em;
    background: linear-gradient(110deg, var(--text-color) 4%, var(--primary) 34%, var(--primary-2) 58%, var(--accent-purple) 88%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .subtitle {
    max-width: 760px;
    margin: 0 auto;
    color: var(--text-muted);
    font-size: clamp(1rem, 2vw, 1.22rem);
    line-height: 1.8;
  }

  .hero-actions {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 1rem;
    margin-top: 2rem;
  }

  .primary-cta,
  .secondary-cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 3rem;
    padding: 0 1.35rem;
    border-radius: 999px;
    font-weight: 800;
    text-decoration: none;
    transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;

    &:hover {
      transform: translateY(-3px);
    }
  }

  .primary-cta {
    color: #fff;
    background: linear-gradient(135deg, var(--primary), var(--primary-2));
    box-shadow: 0 18px 42px rgba(0, 124, 240, 0.28);
  }

  .secondary-cta {
    color: var(--text-color);
    background: var(--surface);
    border: 1px solid var(--border-color);
    backdrop-filter: blur(14px);

    &:hover {
      border-color: rgba(0, 223, 216, 0.42);
      box-shadow: var(--shadow-glow);
    }
  }

  .apps-section {
    position: relative;
  }

  .section-heading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.45rem;
    margin-bottom: 1.8rem;
    text-align: center;

    span {
      color: var(--primary);
      font-size: 0.82rem;
      font-weight: 900;
      letter-spacing: 0.16em;
      text-transform: uppercase;
    }

    h2 {
      font-size: clamp(1.6rem, 3vw, 2.3rem);
      letter-spacing: -0.04em;
    }
  }

  .cards-grid {
    display: grid;
    grid-template-columns: repeat(1, minmax(0, 1fr));
    gap: 1.5rem;
    max-width: 1180px;
    margin: 0 auto;

    @media (min-width: 768px) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  .card {
    --card-primary: var(--primary);
    --card-secondary: var(--primary-2);
    position: relative;
    min-height: 320px;
    color: inherit;
    text-decoration: none;
    border-radius: 1.7rem;
    overflow: hidden;
    background: linear-gradient(var(--surface), var(--surface)) padding-box,
      linear-gradient(135deg, rgba(255, 255, 255, 0.75), var(--card-primary), var(--card-secondary)) border-box;
    border: 1px solid transparent;
    box-shadow: var(--shadow-soft);
    backdrop-filter: blur(18px);
    transition: transform 0.32s ease, box-shadow 0.32s ease;

    &:nth-child(2) {
      --card-primary: #10b981;
      --card-secondary: var(--primary-2);
    }

    &:nth-child(3) {
      --card-primary: var(--accent-purple);
      --card-secondary: var(--primary);
    }

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(130deg, transparent 15%, rgba(255, 255, 255, 0.38) 45%, transparent 62%);
      transform: translateX(-120%);
      transition: transform 0.7s ease;
    }

    &:hover {
      transform: translateY(-10px) scale(1.01);
      box-shadow: 0 28px 80px rgba(0, 124, 240, 0.2);

      &::before {
        transform: translateX(120%);
      }

      .card-glow {
        opacity: 0.78;
        transform: scale(1.05);
      }

      .icon-box {
        transform: translateY(-4px) rotate(-4deg);
      }

      .card-footer strong {
        transform: translateX(4px);
      }
    }
  }

  .card-glow {
    position: absolute;
    inset: auto -35% -35% 15%;
    height: 180px;
    border-radius: 999px;
    background: radial-gradient(circle, color-mix(in srgb, var(--card-primary), transparent 30%), transparent 66%);
    opacity: 0.38;
    filter: blur(12px);
    transition: opacity 0.3s ease, transform 0.3s ease;
  }

  .card-content {
    position: relative;
    z-index: 1;
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 1.55rem;
  }

  .icon-box {
    width: 4rem;
    height: 4rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 1.4rem;
    border-radius: 1.25rem;
    color: #fff;
    background: linear-gradient(135deg, var(--card-primary), var(--card-secondary));
    box-shadow: 0 16px 36px color-mix(in srgb, var(--card-primary), transparent 64%);
    transition: transform 0.3s ease;
  }

  .icon {
    width: 2rem;
    height: 2rem;
  }

  h3 {
    margin-bottom: 0.75rem;
    font-size: 1.45rem;
    letter-spacing: -0.04em;
  }

  p {
    color: var(--text-muted);
    font-size: 0.98rem;
    line-height: 1.7;
  }

  .card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-top: auto;
    padding-top: 2rem;

    span {
      padding: 0.38rem 0.7rem;
      border-radius: 999px;
      color: var(--card-primary);
      font-size: 0.78rem;
      font-weight: 850;
      background: color-mix(in srgb, var(--card-primary), transparent 88%);
      border: 1px solid color-mix(in srgb, var(--card-primary), transparent 72%);
    }

    strong {
      color: var(--text-color);
      font-size: 0.92rem;
      transition: transform 0.25s ease;
    }
  }

  &.dark {
    .hero-badge {
      background: rgba(15, 23, 42, 0.58);
    }

    .card {
      background: linear-gradient(var(--surface), var(--surface)) padding-box,
        linear-gradient(135deg, rgba(148, 163, 184, 0.2), var(--card-primary), var(--card-secondary)) border-box;
    }
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes pulse {
  0%, 100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.16);
  }
}

@media (max-width: 768px) {
  .home {
    padding: 2.4rem 1rem 3rem;

    .container {
      padding: 0;
    }

    .hero-section {
      margin-bottom: 3rem;
    }

    .card {
      min-height: 270px;
    }
  }
}
</style>
