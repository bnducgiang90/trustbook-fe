<script>
import { statusClass } from '@/utils/status-tone'

// A status word coloured by its meaning: done in green, waiting in amber, stopped or refused in red.
export default {
  name: 'StatusText',
  functional: true,
  props: { text: { type: [String, Number], default: '' }, tag: { type: String, default: 'span' } },
  render(h, { props, data, children }) {
    return h(props.tag, { ...data, class: [data.class, statusClass(props.text)] }, children && children.length ? children : props.text)
  }
}
</script>
