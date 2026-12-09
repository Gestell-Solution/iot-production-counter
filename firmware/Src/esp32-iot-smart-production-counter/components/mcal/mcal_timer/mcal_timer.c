#include "mcal_timer.h"
#include "esp_timer.h"

esp_err_t mcal_timer_create(mcal_timer_handle_t *out, const char *name,
                            mcal_timer_cb_t cb, void *arg)
{
    esp_timer_create_args_t a = {
        .callback = cb,
        .arg = arg,
        .dispatch_method = ESP_TIMER_TASK,
        .name = name,
    };
    return esp_timer_create(&a, (esp_timer_handle_t *)out);
}

esp_err_t mcal_timer_start_periodic(mcal_timer_handle_t h, uint64_t period_us)
{
    return esp_timer_start_periodic((esp_timer_handle_t)h, period_us);
}

esp_err_t mcal_timer_start_once(mcal_timer_handle_t h, uint64_t timeout_us)
{
    return esp_timer_start_once((esp_timer_handle_t)h, timeout_us);
}

esp_err_t mcal_timer_stop(mcal_timer_handle_t h)   { return esp_timer_stop((esp_timer_handle_t)h); }
esp_err_t mcal_timer_delete(mcal_timer_handle_t h) { return esp_timer_delete((esp_timer_handle_t)h); }
uint64_t  mcal_timer_now_us(void)                  { return (uint64_t)esp_timer_get_time(); }
uint32_t  mcal_timer_now_ms(void)                  { return (uint32_t)(esp_timer_get_time() / 1000); }
