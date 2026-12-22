import { useState, type HTMLAttributes } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, Check, Clock, GripVertical, MoreVertical, RotateCcw, SkipForward, Trash2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatRelativeDayInline, getNextPlanDay } from '@pantry/core/mealPlan'
import type { MealPlanEntry, MealPlanStatus, Recipe } from '@pantry/core'
import type { RecipeMatchResult } from '@pantry/core/recipeMatching'
import { ServingsStepper } from './ServingsStepper'

interface MealPlanEntryCardProps {
  entry: MealPlanEntry
  recipe: Recipe
  matchResult?: RecipeMatchResult
  onServingsChange: (servings: number) => void
  onStatusChange: (status: MealPlanStatus) => void
  onRemove: () => void
  /** Open the move sheet */
  onMove: () => void
  onMoveToDate: (date: string) => void
  /** Mouse: pointer handlers for dragging the card by its grip (see useMealDrag) */
  dragHandleProps?: HTMLAttributes<HTMLElement>
  /** Touch: press-and-hold handlers for the whole card (see useMealDrag) */
  cardProps?: HTMLAttributes<HTMLElement>
  isDragging?: boolean
}

export function MealPlanEntryCard({
  entry,
  recipe,
  matchResult,
  onServingsChange,
  onStatusChange,
  onRemove,
  onMove,
  onMoveToDate,
  dragHandleProps,
  cardProps,
  isDragging = false,
}: MealPlanEntryCardProps) {
  const navigate = useNavigate()
  const [showMenu, setShowMenu] = useState(false)

  const totalTime = (recipe.prepTimeMinutes || 0) + (recipe.cookTimeMinutes || 0)
  const isPlanned = entry.status === 'planned'
  const missingCount = matchResult
    ? matchResult.missingIngredients.filter((m) => !m.ingredient.isOptional).length
    : 0

  // Cooked meals stay where they were eaten
  const canMove = entry.status !== 'cooked'
  const nextDay = getNextPlanDay(entry.date)
  const nextDayName = formatRelativeDayInline(nextDay)
  const nextDayLabel = /^(today|tomorrow)$/.test(nextDayName) ? `Move to ${nextDayName}` : 'Move to next day'

  // A planned meal opens its recipe linked to this entry, so "I made this" there checks it off
  const recipePath = isPlanned ? `/recipe/${recipe.id}?entry=${entry.id}` : `/recipe/${recipe.id}`

  const menuItems: { label: string; icon: typeof Check; onClick: () => void; danger?: boolean }[] = [
    isPlanned
      ? // Goes through the recipe's cook dialog so the pantry gets deducted
        { label: 'Mark as cooked…', icon: Check, onClick: () => navigate(`${recipePath}&cook=1`) }
      : { label: 'Back to planned', icon: RotateCcw, onClick: () => onStatusChange('planned') },
    ...(canMove
      ? [
          { label: nextDayLabel, icon: ArrowRight, onClick: () => onMoveToDate(nextDay) },
          { label: 'Move to…', icon: CalendarDays, onClick: onMove },
        ]
      : []),
    ...(isPlanned ? [{ label: 'Skip', icon: SkipForward, onClick: () => onStatusChange('skipped') }] : []),
    { label: 'Remove', icon: Trash2, onClick: onRemove, danger: true },
  ]

  return (
    // Touch: press and hold anywhere on a movable card to drag it. No text selection
    // or iOS callout, so the hold isn't taken over by the browser.
    <div
      {...(canMove ? cardProps : undefined)}
      className={cn(
        'group flex gap-1.5 rounded-xl bg-primary-soft p-3 transition-opacity',
        canMove && 'can-hover:pl-1.5 select-none [-webkit-touch-callout:none]',
        entry.status === 'skipped' && 'opacity-60',
        isDragging && 'opacity-40'
      )}
    >
      {/* Mouse only: a grip beside the title line, shown on hover (touch uses press-and-hold).
          It spans the card's height so it stays easy to grab. */}
      {canMove && (
        <button
          {...dragHandleProps}
          data-no-drag
          aria-label={`Move ${recipe.name}`}
          title="Drag to move, or click for more options"
          className="hidden can-hover:flex w-5 -my-3 py-3 flex-shrink-0 self-stretch items-start justify-center rounded-lg text-gray-400 hover:text-gray-600 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <GripVertical className="h-4 w-4 mt-0.5" />
        </button>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2">
          <button
            onClick={() => navigate(recipePath)}
            className="flex-1 min-w-0 text-left"
          >
            <p
              className={cn(
                'text-sm font-medium text-gray-900 truncate',
                entry.status === 'skipped' && 'line-through text-gray-500'
              )}
            >
              {recipe.name}
            </p>
            <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
              {totalTime > 0 && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {totalTime}m
                </span>
              )}
              {entry.status === 'cooked' && (
                <span className="flex items-center gap-0.5 text-green-700 font-medium">
                  <Check className="h-3 w-3" />
                  Cooked
                </span>
              )}
              {entry.status === 'skipped' && <span className="font-medium">Skipped</span>}
              {isPlanned && matchResult && (
                missingCount === 0 ? (
                  <span className="text-green-700">All in pantry</span>
                ) : (
                  <span className="text-amber-700">Need {missingCount} item{missingCount !== 1 ? 's' : ''}</span>
                )
              )}
            </div>
          </button>

          <div className="relative -mr-1.5 -mt-1.5" data-no-drag>
            <button
              onClick={() => setShowMenu(!showMenu)}
              aria-label={`Options for ${recipe.name}`}
              className="w-8 h-8 flex items-center justify-center rounded-full text-gray-500 hover:text-gray-700 hover:bg-black/5"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                <div className="absolute top-full right-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 min-w-[170px]">
                  {menuItems.map((item) => (
                    <button
                      key={item.label}
                      onClick={() => {
                        setShowMenu(false)
                        item.onClick()
                      }}
                      className={cn(
                        'w-full px-4 py-2 text-left text-sm whitespace-nowrap flex items-center gap-3 hover:bg-gray-50',
                        item.danger ? 'text-red-600' : 'text-gray-700'
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {isPlanned ? (
          <div className="mt-2.5" data-no-drag>
            <ServingsStepper value={entry.servings} onChange={onServingsChange} />
          </div>
        ) : (
          <p className="mt-1.5 text-xs text-gray-500">
            {entry.servings} serving{entry.servings !== 1 ? 's' : ''}
          </p>
        )}
      </div>
    </div>
  )
}
