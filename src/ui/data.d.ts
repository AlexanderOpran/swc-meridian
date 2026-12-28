export {}

declare module 'vue' {
  interface HTMLAttributes {
    [name: `data-${string}`]: string | number | undefined
  }
}
