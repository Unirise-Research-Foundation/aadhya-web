import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'
import i18n from '../../i18n'
import LanguageSwitcher from '../LanguageSwitcher'

const renderWithProviders = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      <I18nextProvider i18n={i18n}>{component}</I18nextProvider>
    </BrowserRouter>
  )
}

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders language switcher component', () => {
    renderWithProviders(<LanguageSwitcher />)

    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
  })

  it('displays language options', () => {
    renderWithProviders(<LanguageSwitcher />)

    expect(screen.getByText('English')).toBeInTheDocument()
    expect(screen.getByText('Español')).toBeInTheDocument()
    expect(screen.getByText('Français')).toBeInTheDocument()
    expect(screen.getByText('हिन्दी')).toBeInTheDocument()
  })

  it('calls changeLanguage when language button is clicked', () => {
    const spy = vi.spyOn(i18n, 'changeLanguage')
    renderWithProviders(<LanguageSwitcher />)

    const spanishButton = screen.getByText('Español')
    fireEvent.click(spanishButton)

    expect(spy).toHaveBeenCalledWith('es')
  })
})
