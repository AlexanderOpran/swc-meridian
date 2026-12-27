import 'vue'

declare module 'vue' {
  interface HTMLAttributes {
    popover?: 'manual' | 'auto' | 'hint'
  }

  interface ButtonHTMLAttributes {
    popovertarget?: string
  }

  interface SVGAttributes {
    'data-meridian-tone'?: string
  }
}
