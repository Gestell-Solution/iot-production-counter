#pragma once
#include <stdint.h>
#include "esp_err.h"

typedef void *mcal_timer_handle_t;
typedef void (*mcal_timer_cb_t)(void *arg);

/* Callbacks run in the esp_timer task, not in an ISR. */
esp_err_t mcal_timer_create(mcal_timer_handle_t *out, const char *name,
                            mcal_timer_cb_t cb, void *arg);
esp_err_t mcal_timer_start_periodic(mcal_timer_handle_t h, uint64_t period_us);
esp_err_t mcal_timer_start_once(mcal_timer_handle_t h, uint64_t timeout_us);
esp_err_t mcal_timer_stop(mcal_timer_handle_t h);
esp_err_t mcal_timer_delete(mcal_timer_handle_t h);
uint64_t  mcal_timer_now_us(void);
uint32_t  mcal_timer_now_ms(void);
