idf_component_register(SRCS "mcal_timer.c"
                       INCLUDE_DIRS "include"
                       REQUIRES esp_common
                       PRIV_REQUIRES esp_timer)
