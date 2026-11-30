// The shared UI pieces every tab builds on: what they show and what they do when pressed.

import { useState } from 'react'
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native'
import { Button } from './Button'
import { ChoiceChips } from './ChoiceChips'
import { EmptyState } from './EmptyState'
import { Notice } from './Notice'
import { Stepper } from './Stepper'
import { TextField } from './TextField'

describe('Button', () => {
  test('runs onPress when pressed', async () => {
    const onPress = jest.fn()
    await render(<Button title="Save" onPress={onPress} />)
    await userEvent.setup().press(screen.getByRole('button', { name: 'Save' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  test('does nothing while disabled', async () => {
    const onPress = jest.fn()
    await render(<Button title="Save" onPress={onPress} disabled />)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeDisabled()
    await userEvent.setup().press(button)
    expect(onPress).not.toHaveBeenCalled()
  })

  test('is busy and disabled while loading', async () => {
    const onPress = jest.fn()
    await render(<Button title="Save" onPress={onPress} loading />)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeBusy()
    expect(button).toBeDisabled()
  })
})

describe('TextField', () => {
  function EmailField() {
    const [email, setEmail] = useState('')
    return <TextField label="Email" value={email} onChangeText={setEmail} />
  }

  test('is found by its label and takes typing', async () => {
    await render(<EmailField />)
    await userEvent.setup().type(screen.getByLabelText('Email'), 'sam@example.com')
    expect(screen.getByLabelText('Email')).toHaveDisplayValue('sam@example.com')
  })

  test('shows the error instead of the hint', async () => {
    await render(<TextField label="Email" hint="We never share it" error="Enter your email address." />)
    expect(screen.getByText('Enter your email address.')).toBeOnTheScreen()
    expect(screen.queryByText('We never share it')).not.toBeOnTheScreen()
  })
})

describe('ChoiceChips', () => {
  function UnitPicker() {
    const [unit, setUnit] = useState<'count' | 'lb'>('count')
    return (
      <ChoiceChips
        label="Unit"
        value={unit}
        onChange={setUnit}
        options={[
          { value: 'count', label: 'Count' },
          { value: 'lb', label: 'Pounds' },
        ]}
      />
    )
  }

  test('marks the chosen chip as selected and moves the choice on press', async () => {
    await render(<UnitPicker />)
    expect(screen.getByRole('button', { name: 'Count' })).toBeSelected()
    expect(screen.getByRole('button', { name: 'Pounds' })).not.toBeSelected()

    await userEvent.setup().press(screen.getByRole('button', { name: 'Pounds' }))
    expect(screen.getByRole('button', { name: 'Pounds' })).toBeSelected()
    expect(screen.getByRole('button', { name: 'Count' })).not.toBeSelected()
  })
})

describe('Stepper', () => {
  function People({ start = 2 }: { start?: number }) {
    const [count, setCount] = useState(start)
    return <Stepper label="People" value={count} onChange={setCount} min={1} max={3} formatValue={(n) => `${n} people`} />
  }

  test('shows the value and tells screen readers the range', async () => {
    await render(<People />)
    const stepper = screen.getByRole('adjustable', { name: 'People' })
    expect(screen.getByText('2 people')).toBeOnTheScreen()
    expect(stepper).toHaveAccessibilityValue({ min: 1, max: 3, now: 2, text: '2 people' })
  })

  test('goes up and down with screen reader actions, and stops at the limits', async () => {
    await render(<People />)
    const stepper = screen.getByRole('adjustable', { name: 'People' })
    const act = (actionName: string) => fireEvent(stepper, 'accessibilityAction', { nativeEvent: { actionName } })

    await act('increment')
    expect(screen.getByText('3 people')).toBeOnTheScreen()
    await act('increment')
    expect(screen.getByText('3 people')).toBeOnTheScreen()

    await act('decrement')
    await act('decrement')
    expect(screen.getByText('1 people')).toBeOnTheScreen()
    await act('decrement')
    expect(screen.getByText('1 people')).toBeOnTheScreen()
  })
})

describe('EmptyState and Notice', () => {
  test('EmptyState shows its message and action', async () => {
    const onPress = jest.fn()
    await render(<EmptyState title="Your pantry is empty" message="Add what you have." action={{ label: 'Add an item', onPress }} />)
    expect(screen.getByText('Your pantry is empty')).toBeOnTheScreen()
    await userEvent.setup().press(screen.getByRole('button', { name: 'Add an item' }))
    expect(onPress).toHaveBeenCalled()
  })

  test('an error Notice is an alert that is read out when it appears', async () => {
    await render(<Notice tone="error" message="Couldn't reach the server." />)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveAccessibleName("Couldn't reach the server.")
    expect(alert).toHaveProp('accessibilityLiveRegion', 'polite')
    expect(screen.getByText("Couldn't reach the server.")).toBeOnTheScreen()
  })

  test('an error Notice with a title reads the title, then the message', async () => {
    await render(<Notice tone="error" title="Sync failed" message="Couldn't reach the server." />)
    expect(screen.getByRole('alert')).toHaveAccessibleName("Sync failed, Couldn't reach the server.")
  })

  test('an info Notice is not an alert and is not read out when it appears', async () => {
    await render(<Notice tone="info" message="Demo data stays on this phone." />)
    expect(screen.getByText('Demo data stays on this phone.')).toBeOnTheScreen()
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen()
    // The Notice's outer View is the only thing rendered, so it is the root
    expect(screen.root).toHaveProp('accessibilityLiveRegion', 'none')
  })
})
