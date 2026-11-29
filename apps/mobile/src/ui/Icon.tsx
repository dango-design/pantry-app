// Icons from Ionicons (@expo/vector-icons, included in Expo Go). Use outline names, like the web app's line icons.

import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { colors } from './theme'

export type IconName = ComponentProps<typeof Ionicons>['name']

export interface IconProps {
  name: IconName
  size?: number
  color?: ComponentProps<typeof Ionicons>['color']
}

export function Icon({ name, size = 20, color = colors.text }: IconProps) {
  return <Ionicons name={name} size={size} color={color} />
}
