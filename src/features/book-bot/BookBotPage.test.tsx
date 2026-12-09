import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppProviders } from '@/app/providers';
import { BookBotPage } from './BookBotPage';

describe('BookBotPage', () => {
  it('lets a reader select interests and chat for book recommendations', async () => {
    render(
      <AppProviders>
        <BookBotPage />
      </AppProviders>
    );

    expect(screen.getByRole('heading', { name: /AI Book Advisor Bot/i })).toBeInTheDocument();

    const input = await screen.findByLabelText(/Ask AI Book Bot about your reading interests/i);
    await waitFor(() => expect(input).not.toBeDisabled());

    // Select an interest topic from the Reader Interest Profile
    const mlButton = screen.getByRole('button', { name: /^AI & Machine Learning/i });
    fireEvent.click(mlButton);
    expect(mlButton).toHaveAttribute('aria-pressed', 'true');

    // Ask the bot via free-text chat
    fireEvent.change(input, { target: { value: 'I want books on neural networks and deep learning' } });
    fireEvent.click(screen.getByRole('button', { name: /Send interest message/i }));

    expect(await screen.findByText(/Deep Learning \(Sample\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Pattern Recognition and Machine Learning \(Sample\)/i)).toBeInTheDocument();
  });
});
