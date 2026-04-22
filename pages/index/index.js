const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const TAU = Math.PI * 2
const MIN_OPTIONS = 2
const MAX_OPTIONS = 12

function normalizeRad(rad) {
  let r = rad % TAU
  if (r < 0) r += TAU
  return r
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}

function hashColor(idx) {
  const palette = [
    '#FF6B6B',
    '#FFD93D',
    '#6BCB77',
    '#4D96FF',
    '#9D4EDD',
    '#FF922B',
    '#20C997',
    '#F06595',
    '#339AF0',
    '#845EF7',
    '#22B8CF',
    '#94D82D'
  ]
  return palette[idx % palette.length]
}

function toDisplayText(s) {
  const text = (s || '').trim()
  if (!text) return '（未命名）'
  if (text.length <= 9) return text
  return `${text.slice(0, 8)}…`
}

Page({
  data: {
    options: [],
    spinning: false,
    canvasPx: 320,
    canvasWidth: 320,
    canvasHeight: 320,
    dpr: 1
  },

  _rotation: 0,
  _timer: null,
  _canvas: null,
  _ctx: null,

  onLoad() {
    this.resetOptions()
  },

  onReady() {
    const { windowWidth } = wx.getWindowInfo()
    const { pixelRatio } = wx.getDeviceInfo()
    const canvasPx = Math.floor(clamp(windowWidth * 0.86, 280, 360))
    const dpr = clamp(pixelRatio || 2, 1, 3)

    this.setData({
      canvasPx,
      dpr,
      canvasWidth: Math.floor(canvasPx * dpr),
      canvasHeight: Math.floor(canvasPx * dpr)
    })

    this._initCanvas2d()
  },

  onUnload() {
    this._stopTimer()
  },

  _initCanvas2d() {
    const query = wx.createSelectorQuery().in(this)
    query
      .select('#wheel')
      .fields({ node: true, size: true })
      .exec((res) => {
        const canvas = res?.[0]?.node
        if (!canvas) return
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        canvas.width = this.data.canvasWidth
        canvas.height = this.data.canvasHeight

        this._canvas = canvas
        this._ctx = ctx
        this.drawWheel()
      })
  },

  _stopTimer() {
    if (this._timer) {
      clearInterval(this._timer)
      this._timer = null
    }
  },

  _normalizeOptions(list) {
    const next = [...list]
    if (next.length > MAX_OPTIONS) next.length = MAX_OPTIONS
    while (next.length < MIN_OPTIONS) {
      next.push({ id: `${Date.now()}_${Math.random()}`, text: '' })
    }
    return next
  },

  resetOptions() {
    const base = Array.from({ length: MIN_OPTIONS }).map((_, i) => ({
      id: `${Date.now()}_${i}_${Math.random()}`,
      text: `选项 ${i + 1}`
    }))
    this.setData({ options: base }, () => this.drawWheel())
  },

  addOption() {
    if (this.data.options.length >= MAX_OPTIONS) return
    const options = [...this.data.options, { id: `${Date.now()}_${Math.random()}`, text: '' }]
    this.setData({ options }, () => this.drawWheel())
  },

  removeOption(e) {
    const idx = Number(e.currentTarget.dataset.idx)
    const options = [...this.data.options]
    if (options.length <= MIN_OPTIONS) return
    options.splice(idx, 1)
    this.setData({ options }, () => this.drawWheel())
  },

  onOptionInput(e) {
    const idx = Number(e.currentTarget.dataset.idx)
    const value = e.detail.value
    const options = [...this.data.options]
    options[idx] = { ...options[idx], text: value }
    this.setData({ options }, () => this.drawWheel())
  },

  drawWheel() {
    const normalized = this._normalizeOptions(this.data.options)
    if (normalized.length !== this.data.options.length) this.setData({ options: normalized })

    const options = normalized
    const ctx = this._ctx
    if (!ctx) return
    const { canvasPx, dpr } = this.data

    const size = canvasPx
    const radius = size / 2
    const outerR = radius - 10
    const innerR = radius * 0.18
    const textR = radius * 0.62

    const count = options.length
    const sector = TAU / count
    const startAngle = -Math.PI / 2 + this._rotation

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.data.canvasWidth, this.data.canvasHeight)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.save()
    ctx.translate(radius, radius)

    // 外圈阴影底
    ctx.save()
    ctx.shadowColor = 'rgba(17,24,39,0.14)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 10
    ctx.beginPath()
    ctx.arc(0, 0, outerR, 0, TAU)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.restore()

    // 扇区
    for (let i = 0; i < count; i++) {
      const a0 = startAngle + i * sector
      const a1 = a0 + sector

      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, outerR, a0, a1)
      ctx.closePath()
      ctx.fillStyle = hashColor(i)
      ctx.fill()

      // 分隔线
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(Math.cos(a0) * outerR, Math.sin(a0) * outerR)
      ctx.stroke()
      ctx.restore()

      // 文字
      const mid = a0 + sector / 2
      const x = Math.cos(mid) * textR
      const y = Math.sin(mid) * textR
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(mid + Math.PI / 2)
      ctx.font = 'bold 14px sans-serif'
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.shadowColor = 'rgba(0,0,0,0.22)'
      ctx.shadowBlur = 6
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 2
      ctx.fillText(toDisplayText(options[i].text), 0, 0)
      ctx.restore()
    }

    // 中心圆（仅用于视觉层次，真实“GO”由 WXML 盖住）
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, innerR, 0, TAU)
    ctx.fillStyle = 'rgba(17,24,39,0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.shadowColor = 'rgba(0,0,0,0)'
    ctx.shadowBlur = 0
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 16px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('GO', 0, 0)
    ctx.restore()

    // 外圈描边
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, outerR, 0, TAU)
    ctx.strokeStyle = 'rgba(17,24,39,0.12)'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.restore()

    ctx.restore()
  },

  startSpin() {
    if (this.data.spinning) return

    const options = this._normalizeOptions(this.data.options)
    const count = options.length
    const sector = TAU / count

    // 目标旋转：至少 6 圈 + 随机角度
    const extraTurns = 6 + Math.random() * 2
    const randomAngle = Math.random() * TAU
    const from = this._rotation
    const to = from + extraTurns * TAU + randomAngle

    const duration = 4600
    const start = Date.now()

    this.setData({ spinning: true })
    this._stopTimer()

    this._timer = setInterval(() => {
      const now = Date.now()
      const t = clamp((now - start) / duration, 0, 1)
      const eased = easeOutCubic(t)

      this._rotation = from + (to - from) * eased
      this.drawWheel()

      if (t >= 1) {
        this._stopTimer()
        this._rotation = normalizeRad(this._rotation)
        this.drawWheel()

        // 指针固定在正上方（-90°），索引 = floor(normalize(-rotation)/sector)
        const idx = Math.floor(normalizeRad(-this._rotation) / sector)
        const picked = options[idx] ? (options[idx].text || '').trim() : ''
        const resultText = picked || `选项 ${idx + 1}`

        this.setData({ spinning: false })
        wx.showModal({
          title: '选中了',
          content: resultText,
          showCancel: false
        })
      }
    }, 16)
  }
})

