import { createFortuneStorybookExample } from './fortune-storybook'

const panel = document.getElementById('panel-fortune-storybook')!
createFortuneStorybookExample(panel).setActive(true)
