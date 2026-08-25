import type { Subsystem } from '../types'
import bootstrap from './bootstrap'
import agentLoop from './agent-loop'

export const subsystems: Subsystem[] = [bootstrap, agentLoop]
