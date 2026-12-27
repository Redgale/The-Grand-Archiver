// Threads that need each other: a pool behind a condition variable, a ping-pong, a barrier, timed waits, and printing from threads.
#include <pthread.h>
#include <stdio.h>
#include <stdatomic.h>
#include <time.h>
#include <unistd.h>
#include <emscripten.h>
static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER; static pthread_cond_t c = PTHREAD_COND_INITIALIZER, c2 = PTHREAD_COND_INITIALIZER;
static int jobs[64], head, tail, done, stop; static atomic_int sum; static int ball; static _Thread_local int mine;
static void *pool(void *a) { for (;;) { pthread_mutex_lock(&m); while (head == tail && !stop) pthread_cond_wait(&c, &m); if (head == tail) { pthread_mutex_unlock(&m); return (void *)(long)mine; } int j = jobs[head++ % 64]; pthread_mutex_unlock(&m);
  long x = 0; for (int i = 0; i < 100000; i++) x += i % (j + 1); atomic_fetch_add(&sum, j); mine++; pthread_mutex_lock(&m); done++; pthread_cond_signal(&c2); pthread_mutex_unlock(&m); } }
static void *ping(void *a) { int who = (int)(long)a; for (int i = 0; i < 50; i++) { pthread_mutex_lock(&m); while (ball % 2 != who) pthread_cond_wait(&c, &m); ball++; pthread_cond_broadcast(&c); pthread_mutex_unlock(&m); } printf("ping %d over\n", who); return 0; }
static pthread_t t[3]; static int joined;
static void work(void) {
  for (int i = 0; i < 3; i++) pthread_create(&t[i], 0, pool, 0);
  for (int i = 1; i <= 40; i++) { pthread_mutex_lock(&m); jobs[tail++ % 64] = i; pthread_cond_signal(&c); pthread_mutex_unlock(&m); }
  pthread_mutex_lock(&m); while (done < 40) pthread_cond_wait(&c2, &m); stop = 1; pthread_cond_broadcast(&c); pthread_mutex_unlock(&m);
  for (int i = 0; i < 3; i++) { void *r; pthread_join(t[i], &r); joined += (int)(long)r; }
  pthread_t a, b; pthread_create(&a, 0, ping, (void *)0); pthread_create(&b, 0, ping, (void *)1); pthread_join(a, 0); pthread_join(b, 0);
  struct timespec ts; clock_gettime(CLOCK_REALTIME, &ts); ts.tv_nsec += 50000000; if (ts.tv_nsec >= 1000000000) { ts.tv_nsec -= 1000000000; ts.tv_sec++; }
  pthread_mutex_lock(&m); int late = pthread_cond_timedwait(&c2, &m, &ts); pthread_mutex_unlock(&m); usleep(20000);
  printf("sum=%d jobs=%d ball=%d timedwait=%s\n", sum, joined, ball, late ? "late" : "woken"); MAIN_THREAD_EM_ASM({ globalThis.RESULT = 'sum=' + $0 + ' jobs=' + $1 + ' ball=' + $2; }, sum, joined, ball);
}
#ifdef SIMPLE
static void *add(void *a) { for (int i = 0; i < 1000; i++) atomic_fetch_add(&sum, 1); return 0; }
int main() { for (int i = 0; i < 3; i++) pthread_create(&t[i], 0, add, 0); for (int i = 0; i < 3; i++) pthread_join(t[i], 0); EM_ASM({ globalThis.RESULT = 'sum=' + $0; }, sum); }
#else
int main() { work(); }
#endif
