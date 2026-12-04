import {
  cloneVNode,
  createTextVNode,
  defineComponent,
  h,
  isVNode,
  Text,
  type VNode,
  type VNodeArrayChildren,
} from 'vue'
import { useCurrency } from '~/composables/useCurrency'

const SKIPPED_TAGS = new Set(['code', 'pre', 'script', 'style'])

function transformVNode(node: unknown, formatFn: (text: string) => string): unknown {
  if (typeof node === 'string') {
    return formatFn(node)
  }
  if (Array.isArray(node)) {
    return node.map((child) => transformVNode(child, formatFn))
  }
  if (isVNode(node)) {
    if (typeof node.type === 'string' && SKIPPED_TAGS.has(node.type)) {
      return node
    }
    if (node.type === Text && typeof node.children === 'string') {
      return createTextVNode(formatFn(node.children))
    }
    if (Array.isArray(node.children)) {
      return cloneVNode(
        node,
        null,
        node.children.map((child) => transformVNode(child, formatFn)) as VNodeArrayChildren,
      )
    }
    if (node.children && typeof node.children === 'object' && 'default' in node.children) {
      const origSlots = node.children as Record<string, (() => VNode[]) | undefined>
      if (typeof origSlots.default === 'function') {
        return cloneVNode(node, null, {
          ...origSlots,
          default: () => origSlots.default!().map((child) => transformVNode(child, formatFn)) as VNode[],
        })
      }
    }
  }
  return node
}

/**
 * DRY factory for Nuxt Content prose components (`td`, `p`, `li`, `strong`)
 * that converts inline MAD price tokens reactively without hydration mismatch.
 */
export function createCurrencyProseComponent(tag: 'td' | 'p' | 'li' | 'strong') {
  return defineComponent({
    name: `Prose${tag.charAt(0).toUpperCase()}${tag.slice(1)}`,
    setup(_, { slots }) {
      const { formatInlineMadPrices } = useCurrency()

      return () => {
        const children = slots.default ? slots.default() : []
        return h(
          tag,
          children.map((child) => transformVNode(child, formatInlineMadPrices)),
        )
      }
    },
  })
}
