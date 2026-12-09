#include "esp_log.h"
#include "mcal_gpio.h"
#include "mcal_timer.h"

#define LED_PIN    26
#define SENSOR_PIN 27

static const char *TAG = "main";
static volatile uint32_t s_edges = 0;

static void sensor_isr(void *arg) { s_edges++; }   /* ISR: no logging here */

static void blink_cb(void *arg)
{
    static bool on = false;
    on = !on;
    mcal_gpio_write(LED_PIN, on);
    ESP_LOGI(TAG, "tick, led=%d, sensor edges=%lu", on, (unsigned long)s_edges);
}

void app_main(void)
{
    mcal_gpio_init(LED_PIN, MCAL_GPIO_OUTPUT);
    mcal_gpio_init(SENSOR_PIN, MCAL_GPIO_INPUT_PULLUP);
    mcal_gpio_attach_isr(SENSOR_PIN, MCAL_GPIO_EDGE_FALLING, sensor_isr, NULL);

    mcal_timer_handle_t t;
    mcal_timer_create(&t, "blink", blink_cb, NULL);
    mcal_timer_start_periodic(t, 1000000);
}
