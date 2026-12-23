package handlers

import (
	"context"
	"log"
	"sync"
	"time"
)

// roundLoop does the same work again and again until Shutdown. Automations and
// campaigns send their emails from one each.
type roundLoop struct {
	name     string
	stop     chan struct{}
	stopOnce sync.Once
	rounds   sync.WaitGroup
}

func newRoundLoop(name string) *roundLoop {
	return &roundLoop{name: name, stop: make(chan struct{})}
}

// repeat runs a round every interval, or right after the last one if that had
// more to do.
func (l *roundLoop) repeat(interval time.Duration, round func() (more bool)) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for !l.stopping() {
		l.rounds.Add(1)
		more := round()
		l.rounds.Done()

		if more {
			continue
		}

		select {
		case <-l.stop:
		case <-ticker.C:
		}
	}
}

func (l *roundLoop) stopping() bool {
	select {
	case <-l.stop:
		return true
	default:
		return false
	}
}

// Shutdown lets the emails being sent finish and starts no others.
func (l *roundLoop) Shutdown(ctx context.Context) {
	l.stopOnce.Do(func() { close(l.stop) })

	done := make(chan struct{})
	go func() {
		l.rounds.Wait()
		close(done)
	}()

	select {
	case <-done:
	case <-ctx.Done():
		log.Printf("[%s] Shutdown: still sending", l.name)
	}
}
