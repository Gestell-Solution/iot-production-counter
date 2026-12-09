#include "mcal_gpio.h"
#include "driver/gpio.h"

esp_err_t mcal_gpio_init(uint8_t pin, mcal_gpio_mode_t mode)
{
    gpio_config_t cfg = {
        .pin_bit_mask = 1ULL << pin,
        .mode = (mode == MCAL_GPIO_OUTPUT) ? GPIO_MODE_OUTPUT : GPIO_MODE_INPUT,
        .pull_up_en = (mode == MCAL_GPIO_INPUT_PULLUP) ? GPIO_PULLUP_ENABLE : GPIO_PULLUP_DISABLE,
        .pull_down_en = GPIO_PULLDOWN_DISABLE,
        .intr_type = GPIO_INTR_DISABLE,
    };
    return gpio_config(&cfg);
}

esp_err_t mcal_gpio_write(uint8_t pin, bool level)
{
    return gpio_set_level((gpio_num_t)pin, level ? 1 : 0);
}

int mcal_gpio_read(uint8_t pin)
{
    return gpio_get_level((gpio_num_t)pin);
}

esp_err_t mcal_gpio_attach_isr(uint8_t pin, mcal_gpio_edge_t edge,
                               mcal_gpio_isr_cb_t cb, void *arg)
{
    gpio_int_type_t t = (edge == MCAL_GPIO_EDGE_RISING)  ? GPIO_INTR_POSEDGE :
                        (edge == MCAL_GPIO_EDGE_FALLING) ? GPIO_INTR_NEGEDGE :
                                                           GPIO_INTR_ANYEDGE;
    esp_err_t err = gpio_set_intr_type((gpio_num_t)pin, t);
    if (err != ESP_OK) return err;

    err = gpio_install_isr_service(0);
    if (err != ESP_OK && err != ESP_ERR_INVALID_STATE) return err;

    err = gpio_isr_handler_add((gpio_num_t)pin, (gpio_isr_t)cb, arg);
    if (err != ESP_OK) return err;
    return gpio_intr_enable((gpio_num_t)pin);
}
