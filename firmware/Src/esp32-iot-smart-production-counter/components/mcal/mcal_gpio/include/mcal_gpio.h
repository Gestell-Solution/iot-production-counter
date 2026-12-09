#pragma once
#include <stdint.h>
#include <stdbool.h>
#include "esp_err.h"

typedef enum {
    MCAL_GPIO_INPUT,
    MCAL_GPIO_INPUT_PULLUP,
    MCAL_GPIO_OUTPUT
} mcal_gpio_mode_t;

typedef enum {
    MCAL_GPIO_EDGE_RISING,
    MCAL_GPIO_EDGE_FALLING,
    MCAL_GPIO_EDGE_BOTH
} mcal_gpio_edge_t;

typedef void (*mcal_gpio_isr_cb_t)(void *arg);

esp_err_t mcal_gpio_init(uint8_t pin, mcal_gpio_mode_t mode);
esp_err_t mcal_gpio_write(uint8_t pin, bool level);
int       mcal_gpio_read(uint8_t pin);
esp_err_t mcal_gpio_attach_isr(uint8_t pin, mcal_gpio_edge_t edge,
                               mcal_gpio_isr_cb_t cb, void *arg);
