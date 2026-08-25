import type { Subsystem } from '../types'
import bootstrap from './bootstrap'
import agentLoop from './agent-loop'
import toolSystem from './tool-system'
import permission from './permission'

export const subsystems: Subsystem[] = [bootstrap, agentLoop, toolSystem, permission]
