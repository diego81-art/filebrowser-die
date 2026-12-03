<template>
  <span v-if="false"></span>
</template>

<script>
export default {
  name: "ActivityViewerButton",
  props: {
    href: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      default: "",
    },
    description: {
      type: String,
      default: "",
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
};
</script>
